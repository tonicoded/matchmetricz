/** Fits the per-shot xG model in lib/model/shotxg.ts.
 *
 *  Collects every shot from ESPN's commentary for finished league matches
 *  since --from, fits a logistic regression by Newton's method, and reports
 *  log loss on a held-out fifth (split by match, so no match is in both) next
 *  to the log loss of simply predicting the base conversion rate.
 *
 *  `npm run fit:xg -- --from 2026-08-01 --cache /tmp/espn-summaries`
 *  Paste the printed block into XG_MODEL. */
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LEAGUES } from '../lib/config/leagues';
import { scoreboardRange } from '../lib/providers/espn';
import { fetchJson } from '../lib/providers/http';
import { parseCentre, type Shot } from '../lib/providers/espn-centre';
import { FEATURE_NAMES, features } from '../lib/model/shotxg';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

async function main() {
  const from = new Date(arg('from', '2026-08-01'));
  const cache = arg('cache', '/tmp/espn-summaries');
  mkdirSync(cache, { recursive: true });

  const byMatch: Shot[][] = [];
  for (const config of LEAGUES) {
    const matches = (await scoreboardRange(config.id, from, new Date())).filter((m) => m.state === 'post');
    process.stdout.write(`${config.name}: ${matches.length} matches `);
    let done = 0;
    for (const match of matches) {
      const file = join(cache, `${config.espn}-${match.id}.json`);
      let payload: Record<string, unknown>;
      if (existsSync(file)) payload = JSON.parse(readFileSync(file, 'utf8'));
      else {
        try {
          payload = await fetchJson(`${SITE}/${config.espn}/summary?event=${match.id}`, {
            source: 'fit-xg',
            revalidate: 0,
            concurrency: 3,
          });
          writeFileSync(file, JSON.stringify(payload));
        } catch {
          continue;
        }
      }
      const header = (payload as any).header?.competitions?.[0]?.competitors ?? [];
      const home = header.find((c: any) => c.homeAway === 'home')?.team?.displayName;
      const away = header.find((c: any) => c.homeAway === 'away')?.team?.displayName;
      const centre = home && away ? parseCentre(payload as any, home, away) : null;
      if (centre?.shots.length) byMatch.push(centre.shots);
      done += 1;
    }
    console.log(`-> ${done} read`);
  }

  // Split by match.
  const test = byMatch.filter((_, i) => i % 5 === 0).flat();
  const train = byMatch.filter((_, i) => i % 5 !== 0).flat();
  const all = byMatch.flat();
  const pens = all.filter((s) => s.situation === 'penalty');
  const penaltyRate = pens.length ? pens.filter((s) => s.outcome === 'goal').length / pens.length : 0.76;

  const rows = (shots: Shot[]) =>
    shots.filter((s) => s.situation !== 'penalty').map((s) => ({ x: features(s), y: s.outcome === 'goal' ? 1 : 0 }));
  const trainRows = rows(train);
  const testRows = rows(test);

  // Newton-Raphson with a touch of ridge.
  const k = FEATURE_NAMES.length;
  let w = new Array(k).fill(0);
  for (let iter = 0; iter < 30; iter += 1) {
    const grad = new Array(k).fill(0);
    const hess = Array.from({ length: k }, () => new Array(k).fill(0));
    for (const r of trainRows) {
      const z = r.x.reduce((s, v, i) => s + v * w[i], 0);
      const p = 1 / (1 + Math.exp(-z));
      for (let i = 0; i < k; i += 1) {
        grad[i] += (p - r.y) * r.x[i];
        for (let j = 0; j < k; j += 1) hess[i][j] += p * (1 - p) * r.x[i] * r.x[j];
      }
    }
    for (let i = 1; i < k; i += 1) {
      grad[i] += 0.5 * w[i];
      hess[i][i] += 0.5;
    }
    const step = solve(hess, grad);
    w = w.map((v, i) => v - step[i]);
    if (Math.max(...step.map(Math.abs)) < 1e-8) break;
  }

  const ll = (data: { x: number[]; y: number }[], predict: (x: number[]) => number) =>
    data.reduce((s, r) => {
      const p = Math.min(1 - 1e-9, Math.max(1e-9, predict(r.x)));
      return s - (r.y ? Math.log(p) : Math.log(1 - p));
    }, 0) / data.length;
  const base = trainRows.reduce((s, r) => s + r.y, 0) / trainRows.length;
  const model = (x: number[]) => 1 / (1 + Math.exp(-x.reduce((s, v, i) => s + v * w[i], 0)));

  // Calibration by decile of predicted xG on the held-out set.
  const scored = testRows.map((r) => ({ p: model(r.x), y: r.y })).sort((a, b) => a.p - b.p);
  console.log('\nheld-out calibration (predicted vs actual):');
  for (let d = 0; d < 5; d += 1) {
    const part = scored.slice(Math.floor((d * scored.length) / 5), Math.floor(((d + 1) * scored.length) / 5));
    const p = part.reduce((s, r) => s + r.p, 0) / part.length;
    const a = part.reduce((s, r) => s + r.y, 0) / part.length;
    console.log(`  ${(p * 100).toFixed(1).padStart(5)}%  vs  ${(a * 100).toFixed(1).padStart(5)}%  (n=${part.length})`);
  }

  console.log(`\nmatches ${byMatch.length}, shots ${all.length} (train ${trainRows.length}, test ${testRows.length}), penalties ${pens.length}`);
  console.log(`goal rate ${(base * 100).toFixed(1)}%`);
  console.log(`held-out log loss: model ${ll(testRows, model).toFixed(4)}  base rate ${ll(testRows, () => base).toFixed(4)}`);
  console.log(`\nXG_MODEL = {\n  coefficients: [${w.map((v) => v.toFixed(4)).join(', ')}],\n  penalty: ${penaltyRate.toFixed(3)},\n  fittedOn: ${trainRows.length},\n  heldOutLogLoss: ${ll(testRows, model).toFixed(4)},\n  baseRateLogLoss: ${ll(testRows, () => base).toFixed(4)},\n}`);
  FEATURE_NAMES.forEach((n, i) => console.log(`  ${n.padEnd(16)} ${w[i].toFixed(4)}`));
}

/** Gaussian elimination. */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c += 1) {
    let pivot = c;
    for (let r = c + 1; r < n; r += 1) if (Math.abs(m[r][c]) > Math.abs(m[pivot][c])) pivot = r;
    [m[c], m[pivot]] = [m[pivot], m[c]];
    for (let r = 0; r < n; r += 1) {
      if (r === c || m[c][c] === 0) continue;
      const f = m[r][c] / m[c][c];
      for (let j = c; j <= n; j += 1) m[r][j] -= f * m[c][j];
    }
  }
  return m.map((row, i) => (row[i] === 0 ? 0 : row[n] / row[i]));
}

main();
