/** What is each input actually worth?
 *
 *  Walks the backtest once per setting with one nudge switched off, and
 *  reports the damage. A nudge that costs nothing when removed is not
 *  earning its place, and a nudge that costs nothing is usually one that is
 *  saying the same thing as another one.
 *
 *  Run twice: with the bookmaker pooled in at its real weight, which is what
 *  a reader sees, and with it at zero, which is the model on its own merits.
 *  The first number is what ships; the second is where there is room.
 *
 *  `npm run ablate -- --from 2025-09-01 --seasons 4`
 */
import { LEAGUES } from '../lib/config/leagues';
import { history } from '../lib/providers/history';
import { backtestLeague, summarize } from '../lib/model/backtest';
import { BLEND, setBlend } from '../lib/model/blend';
import type { HistoricalMatch, LeagueId } from '../lib/types';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const NUDGES: (keyof typeof BLEND)[] = [
  'eloPerHundred',
  'formPerPpg',
  'h2hTilt',
  'venuePerPpg',
  'restPerDay',
  'tablePerTenPlaces',
];

async function main() {
  const from = new Date(arg('from', '2025-09-01'));
  const seasons = Number(arg('seasons', '4'));

  const data: { id: LeagueId; matches: HistoricalMatch[] }[] = [];
  for (const config of LEAGUES.filter((l) => l.csvDivision)) {
    process.stdout.write(`loading ${config.name}… `);
    data.push({ id: config.id, matches: await history(config.id, seasons) });
    console.log('ok');
  }

  const run = () => summarize('x', data.flatMap((d) => backtestLeague(d.id, d.matches, { from })));
  const original = { ...BLEND };

  for (const marketWeight of [original.marketWeight, 0]) {
    setBlend({ ...original, marketWeight });
    const base = run();
    console.log(
      `\n=== market weight ${marketWeight} ===  n=${base.matches}  ` +
        `acc ${(base.accuracy * 100).toFixed(2)}%  brier ${base.brier.toFixed(4)}  ` +
        `logloss ${base.logLoss.toFixed(4)}`,
    );
    console.log(
      'removing'.padEnd(22) + 'acc'.padStart(8) + 'Δacc'.padStart(9) +
        'brier'.padStart(9) + 'Δbrier'.padStart(10) + 'logloss'.padStart(10) + 'Δll'.padStart(10),
    );
    console.log('-'.repeat(78));

    for (const key of NUDGES) {
      setBlend({ ...original, marketWeight, [key]: 0 });
      const m = run();
      // Read the deltas with their direction in mind: for Brier and log loss
      // a positive delta means the model got worse without that input, so it
      // was doing something. For accuracy it is the other way round, and a
      // negative delta is the one that says the input earned its place. An
      // input worth keeping moves all three the same way.
      console.log(
        String(key).padEnd(22) +
          `${(m.accuracy * 100).toFixed(2)}%`.padStart(8) +
          `${((m.accuracy - base.accuracy) * 100).toFixed(2)}`.padStart(9) +
          m.brier.toFixed(4).padStart(9) +
          (m.brier - base.brier).toFixed(4).padStart(10) +
          m.logLoss.toFixed(4).padStart(10) +
          (m.logLoss - base.logLoss).toFixed(4).padStart(10),
      );
    }

    // And all of them at once: what the bare Dixon-Coles fit is worth.
    setBlend({
      ...original,
      marketWeight,
      ...Object.fromEntries(NUDGES.map((k) => [k, 0])),
    });
    const bare = run();
    console.log('-'.repeat(78));
    console.log(
      'all six (bare fit)'.padEnd(22) +
        `${(bare.accuracy * 100).toFixed(2)}%`.padStart(8) +
        `${((bare.accuracy - base.accuracy) * 100).toFixed(2)}`.padStart(9) +
        bare.brier.toFixed(4).padStart(9) +
        (bare.brier - base.brier).toFixed(4).padStart(10) +
        bare.logLoss.toFixed(4).padStart(10) +
        (bare.logLoss - base.logLoss).toFixed(4).padStart(10),
    );
  }

  setBlend(original);
}

main();
