/** Two questions the first sweep left open:
 *  1. does the shot weight hold up on a different window, or was it noise?
 *  2. the market beats us outright — are we weighting it enough?
 *
 *  Note, added later: this script's premise named the closing line. It is
 *  not. The parser reads football-data's plain odds columns, which are the
 *  opening price; the C-prefixed twins are the close. `npm run experiment`
 *  supersedes this. */
import { LEAGUES } from '../lib/config/leagues';
import { history } from '../lib/providers/history';
import { backtestLeague, summarize } from '../lib/model/backtest';
import { BLEND, setBlend } from '../lib/model/blend';
import { setFitDefaults } from '../lib/model/dixon-coles';
import type { HistoricalMatch, LeagueId } from '../lib/types';

async function main() {
  const data: { id: LeagueId; matches: HistoricalMatch[] }[] = [];
  for (const config of LEAGUES.filter((l) => l.csvDivision)) {
    data.push({ id: config.id, matches: await history(config.id, 4) });
  }
  const run = (from: Date) =>
    summarize('x', data.flatMap((d) => backtestLeague(d.id, d.matches, { from })));

  const windows: [string, Date][] = [
    ['2023-09-01 →', new Date('2023-09-01')],
    ['2025-01-01 →', new Date('2025-01-01')],
  ];

  console.log('=== shot weight, held-out windows (market blended out) ===');
  setBlend({ marketWeight: 0 });
  for (const [label, from] of windows) {
    const line: string[] = [];
    for (const weight of [0, 0.3, 0.6]) {
      setFitDefaults({ shotWeight: weight });
      const m = run(from);
      line.push(`w=${weight} acc ${(m.accuracy * 100).toFixed(2)}% ll ${m.logLoss.toFixed(4)}`);
    }
    const n = run(from).matches;
    console.log(`${label} n=${n}  ${line.join('  |  ')}`);
  }

  console.log('\n=== market weight, full model ===');
  setFitDefaults({ shotWeight: 0 });
  const from = new Date('2024-09-01');
  console.log('weight    n      1X2      Brier     LogLoss');
  for (const weight of [0, 0.25, 0.4, 0.55, 0.7, 0.85, 1]) {
    setBlend({ marketWeight: weight });
    const m = run(from);
    console.log(
      `${weight.toFixed(2).padStart(6)}  ${String(m.matches).padStart(5)}  ` +
        `${(m.accuracy * 100).toFixed(2)}%  ${m.brier.toFixed(4)}  ${m.logLoss.toFixed(4)}` +
        (weight === 0.55 ? '   <- current' : ''),
    );
  }
  const m = run(from);
  console.log(
    `\nmarket alone (opening odds): acc ${((m.baselineAccuracy ?? 0) * 100).toFixed(2)}%  brier ${m.baselineBrier?.toFixed(4)}`,
  );
  setBlend({ marketWeight: BLEND.marketWeight });
}
main();
