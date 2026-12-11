/** Walk-forward test of the European strength layer.
 *  `npx tsx scripts/europe-eval.ts --from 2025-07-01`
 *
 *  Each month: refit the pooled domestic model and the European layer on
 *  everything before the first of the month, then predict that month's
 *  European games. Compares the old way (pooled domestic fit, domestic Elo)
 *  with the European scale, by log loss and Brier score. */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { LEAGUES } from '../lib/config/leagues';
import { allHistory } from '../lib/providers/history';
import { europeanResults, parseScoreboard, type CupResult } from '../lib/providers/europe';
import type { HistoricalMatch } from '../lib/types';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fitLeague } from '../lib/model/dixon-coles';
import { buildElo, type EloTable } from '../lib/model/elo';
import { predictFrom } from '../lib/model/engine';
import { europeanLeagueFit, fitEurope, leagueOfClubs, EUROPE_DEFAULTS } from '../lib/model/europe';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

type Score = { n: number; ll: number; brier: number; hit: number };
const blank = (): Score => ({ n: 0, ll: 0, brier: 0, hit: 0 });
function add(s: Score, p: { home: number; draw: number; away: number }, y: 'home' | 'draw' | 'away') {
  s.n += 1;
  s.ll += -Math.log(Math.max(1e-9, p[y]));
  s.brier += (['home', 'draw', 'away'] as const).reduce((a, k) => a + ((k === y ? 1 : 0) - p[k]) ** 2, 0);
  const pick = (['home', 'draw', 'away'] as const).reduce((a, k) => (p[k] > p[a] ? k : a), 'home' as 'home' | 'draw' | 'away');
  s.hit += pick === y ? 1 : 0;
}
const fmt = (s: Score) =>
  `n=${String(s.n).padStart(4)}  logloss ${(s.ll / s.n).toFixed(4)}  brier ${(s.brier / s.n).toFixed(4)}  acc ${((100 * s.hit) / s.n).toFixed(1)}%`;

const tuning = {
  decay: Number(arg('decay', String(EUROPE_DEFAULTS.decay))),
  clubPrior: Number(arg('club-prior', String(EUROPE_DEFAULTS.clubPrior))),
  leaguePrior: Number(arg('league-prior', String(EUROPE_DEFAULTS.leaguePrior))),
};

async function main() {
  const from = new Date(arg('from', '2025-07-01'));
  const domesticIds = LEAGUES.filter((l) => l.csvDivision).map((l) => l.id);
  // --cache <file> keeps the downloads between runs, so a settings sweep
  // compares like with like instead of whatever ESPN served that minute.
  const cache = arg('cache', '');
  let domestic: HistoricalMatch[];
  let cups: CupResult[];
  if (cache && existsSync(cache)) ({ domestic, cups } = JSON.parse(readFileSync(cache, 'utf8')));
  else {
    const raw = arg('raw', '');
    [domestic, cups] = await Promise.all([
      allHistory(domesticIds, 6),
      raw
        ? readdirSync(raw)
            .filter((f) => f.endsWith('.json'))
            .flatMap((f) => parseScoreboard(JSON.parse(readFileSync(join(raw, f), 'utf8')), f.slice(0, f.lastIndexOf('_'))))
            .filter((r, i, all) => all.findIndex((x) => x.id === r.id) === i)
            .sort((a, b) => a.date.localeCompare(b.date))
        : europeanResults(4),
    ]);
    if (cache) writeFileSync(cache, JSON.stringify({ domestic, cups }));
  }
  console.log(`${domestic.length} domestic matches, ${cups.length} European results`);

  const scores: Record<string, Record<string, Score>> = {};
  const bump = (model: string, group: string, p: any, y: any) => {
    scores[model] ??= {};
    for (const g of ['all', group]) add((scores[model][g] ??= blank()), p, y);
  };
  const calib = Array.from({ length: 10 }, () => ({ p: 0, hit: 0, n: 0 }));
  const empty: EloTable = { ratings: new Map(), games: new Map(), asOf: '' };

  const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
  while (cursor < new Date()) {
    const next = new Date(cursor);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const games = cups.filter((c) => new Date(c.date) >= cursor && new Date(c.date) < next);
    if (games.length) {
      const before = domestic.filter((m) => new Date(m.date) < cursor);
      const pooled = fitLeague('pooled', before, { asOf: cursor });
      const elo = buildElo(before);
      const leagueOf = leagueOfClubs(before);
      const europe = fitEurope(pooled, leagueOf, cups, { asOf: cursor, ...tuning });
      const euroFit = europeanLeagueFit(pooled, europe, leagueOf);
      for (const g of games) {
        const y = g.homeGoals > g.awayGoals ? 'home' : g.homeGoals < g.awayGoals ? 'away' : 'draw';
        const known = [g.homeTeam, g.awayTeam].filter((t) => pooled.teams.has(t)).length;
        const group = known === 2 ? 'both modelled' : known === 1 ? 'one modelled' : 'neither modelled';
        const base = { leagueId: 'champions-league' as const, matchId: g.id, kickoff: new Date(g.date), homeId: g.homeTeam, awayId: g.awayTeam };
        bump('old (pooled + domestic Elo)', group, predictFrom({ fit: pooled, matches: before, elo }, base).probabilities, y);
        const pe = predictFrom({ fit: euroFit, matches: before, elo: empty }, base).probabilities;
        bump('european scale', group, pe, y);
        for (const k of ['home', 'draw', 'away'] as const) {
          const b = Math.min(9, Math.floor(pe[k] * 10));
          calib[b].p += pe[k];
          calib[b].hit += k === y ? 1 : 0;
          calib[b].n += 1;
        }
        bump('european scale + Elo', group, predictFrom({ fit: euroFit, matches: before, elo }, base).probabilities, y);
        bump('base rate', group, { home: 0.45, draw: 0.25, away: 0.3 }, y);
      }
      process.stdout.write(`${cursor.toISOString().slice(0, 7)}: ${games.length} games, offsets ${[...europe.offsets].map(([l, o]) => `${l.slice(0, 6)} ${o.toFixed(2)}`).join(' ')}\n`);
    }
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  for (const [model, groups] of Object.entries(scores)) {
    console.log(`\n${model}`);
    for (const g of ['all', 'both modelled', 'one modelled', 'neither modelled']) if (groups[g]) console.log(`  ${g.padEnd(17)} ${fmt(groups[g])}`);
  }
  console.log('\nCalibration, european scale (forecast vs how often it happened)');
  calib.forEach((c, i) => c.n && console.log(`  ${i * 10}-${i * 10 + 10}%  predicted ${((100 * c.p) / c.n).toFixed(1)}%  actual ${((100 * c.hit) / c.n).toFixed(1)}%  n=${c.n}`));
  console.log('\nsettings', tuning);
}
main();
