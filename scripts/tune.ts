/** Sweeps blend weights against the walk-forward backtest and prints the best.
 *  Not part of the app: the winning numbers get written into lib/model/blend.ts. */
import { LEAGUES } from '../lib/config/leagues';
import { history } from '../lib/providers/history';
import { backtestLeague, summarize } from '../lib/model/backtest';
import { BLEND, setBlend } from '../lib/model/blend';
import { FIT_DEFAULTS, setFitDefaults } from '../lib/model/dixon-coles';
import { ELO_DEFAULTS, setEloDefaults } from '../lib/model/elo';
import type { HistoricalMatch, LeagueId } from '../lib/types';

const FROM = new Date(process.argv.includes('--from') ? process.argv[process.argv.indexOf('--from') + 1] : '2025-09-01');

async function main() {
  const data: { id: LeagueId; matches: HistoricalMatch[] }[] = [];
  for (const config of LEAGUES.filter((l) => l.csvDivision)) {
    data.push({ id: config.id, matches: await history(config.id, 4) });
  }

  const run = (label: string) => {
    const rows = data.flatMap((d) => backtestLeague(d.id, d.matches, { from: FROM }));
    const m = summarize(label, rows);
    return m;
  };

  const base = run('baseline');
  console.log(`baseline: n=${base.matches} acc=${(base.accuracy * 100).toFixed(2)}% brier=${base.brier.toFixed(4)} logloss=${base.logLoss.toFixed(4)} | market acc=${((base.baselineAccuracy ?? 0) * 100).toFixed(2)}% brier=${base.baselineBrier?.toFixed(4)}\n`);

  // Tune the model on its own merits first: with the bookmaker blended in at
  // full strength every other weight looks irrelevant, which teaches us nothing.
  setBlend({ marketWeight: 0 });

  const fitSweeps: [keyof typeof FIT_DEFAULTS, number[]][] = [
    ['decay', [0.0015, 0.003, 0.0042, 0.006, 0.009, 0.014]],
    ['prior', [1, 3, 6, 10, 16]],
  ];
  for (const [key, values] of fitSweeps) {
    let best = { value: FIT_DEFAULTS[key], logLoss: Infinity, accuracy: 0 };
    const line: string[] = [];
    for (const value of values) {
      setFitDefaults({ [key]: value } as never);
      const m = run(String(value));
      line.push(`${value}→ll ${m.logLoss.toFixed(4)}/acc ${(m.accuracy * 100).toFixed(1)}%`);
      if (m.logLoss < best.logLoss) best = { value, logLoss: m.logLoss, accuracy: m.accuracy };
    }
    setFitDefaults({ [key]: best.value } as never);
    console.log(`fit.${String(key).padEnd(16)} best=${best.value}  (ll ${best.logLoss.toFixed(4)}, acc ${(best.accuracy * 100).toFixed(1)}%)`);
    console.log(`  ${line.join('  |  ')}`);
  }

  const eloSweeps: [keyof typeof ELO_DEFAULTS, number[]][] = [
    ['k', [12, 20, 28, 36]],
    ['homeAdvantage', [45, 65, 85]],
    ['seasonRegression', [0, 0.15, 0.25, 0.4]],
  ];
  for (const [key, values] of eloSweeps) {
    let best = { value: ELO_DEFAULTS[key], logLoss: Infinity, accuracy: 0 };
    const line: string[] = [];
    for (const value of values) {
      setEloDefaults({ [key]: value } as never);
      const m = run(String(value));
      line.push(`${value}→ll ${m.logLoss.toFixed(4)}/acc ${(m.accuracy * 100).toFixed(1)}%`);
      if (m.logLoss < best.logLoss) best = { value, logLoss: m.logLoss, accuracy: m.accuracy };
    }
    setEloDefaults({ [key]: best.value } as never);
    console.log(`elo.${String(key).padEnd(16)} best=${best.value}  (ll ${best.logLoss.toFixed(4)}, acc ${(best.accuracy * 100).toFixed(1)}%)`);
    console.log(`  ${line.join('  |  ')}`);
  }

  const sweeps: [keyof typeof BLEND, number[]][] = [
    ['eloPerHundred', [0.06, 0.09, 0.115, 0.14, 0.18]],
    ['formPerPpg', [0, 0.05, 0.085, 0.12, 0.16]],
    ['venuePerPpg', [0, 0.03, 0.055, 0.09]],
    ['h2hTilt', [0, 0.03, 0.052, 0.08]],
    ['tablePerTenPlaces', [0, 0.03, 0.06]],
    ['restPerDay', [0, 0.012, 0.025]],
    // The market goes last, once the model stands on its own.
    ['marketWeight', [0, 0.15, 0.3, 0.45, 0.6]],
  ];

  for (const [key, values] of sweeps) {
    const original = BLEND[key];
    let best = { value: original, logLoss: Infinity, brier: Infinity, accuracy: 0 };
    const line: string[] = [];
    for (const value of values) {
      setBlend({ [key]: value } as never);
      const m = run(String(value));
      line.push(`${value}→ll ${m.logLoss.toFixed(4)}/br ${m.brier.toFixed(4)}/acc ${(m.accuracy * 100).toFixed(1)}%`);
      if (m.logLoss < best.logLoss) best = { value, logLoss: m.logLoss, brier: m.brier, accuracy: m.accuracy };
    }
    setBlend({ [key]: best.value } as never);
    console.log(`${key.padEnd(20)} best=${best.value}  (ll ${best.logLoss.toFixed(4)}, acc ${(best.accuracy * 100).toFixed(1)}%)`);
    console.log(`  ${line.join('  |  ')}`);
  }

  const tuned = run('tuned');
  console.log(`\ntuned: acc=${(tuned.accuracy * 100).toFixed(2)}% brier=${tuned.brier.toFixed(4)} logloss=${tuned.logLoss.toFixed(4)}`);
  console.log('\nfinal weights:', JSON.stringify({ blend: BLEND, fit: FIT_DEFAULTS, elo: ELO_DEFAULTS }, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });
