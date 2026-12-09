/** Sweeps the shot-weight against the walk-forward backtest.
 *  Model-only (market blended out), because with the bookmaker pooled in at
 *  full strength every internal change looks like noise. */
import { LEAGUES } from '../lib/config/leagues';
import { history } from '../lib/providers/history';
import { backtestLeague, summarize } from '../lib/model/backtest';
import { setBlend } from '../lib/model/blend';
import { setFitDefaults } from '../lib/model/dixon-coles';
import type { HistoricalMatch, LeagueId } from '../lib/types';

const FROM = new Date(
  process.argv.includes('--from') ? process.argv[process.argv.indexOf('--from') + 1] : '2024-09-01',
);

async function main() {
  const data: { id: LeagueId; matches: HistoricalMatch[] }[] = [];
  for (const config of LEAGUES.filter((l) => l.csvDivision)) {
    data.push({ id: config.id, matches: await history(config.id, 4) });
  }

  const run = (label: string) =>
    summarize(label, data.flatMap((d) => backtestLeague(d.id, d.matches, { from: FROM })));

  console.log(`walk-forward from ${FROM.toISOString().slice(0, 10)}, market blended out\n`);
  console.log('shotWeight   n      1X2      Brier     LogLoss');
  setBlend({ marketWeight: 0 });

  for (const weight of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1]) {
    setFitDefaults({ shotWeight: weight });
    const m = run(String(weight));
    console.log(
      `${weight.toFixed(2).padStart(8)}  ${String(m.matches).padStart(5)}  ` +
        `${(m.accuracy * 100).toFixed(2)}%  ${m.brier.toFixed(4)}  ${m.logLoss.toFixed(4)}`,
    );
  }
}
main();
