/** Structural sweeps against the walk-forward backtest.
 *
 *  Every candidate is scored on two disjoint windows: one to choose on, one
 *  to confirm on. A setting that only wins on the window it was chosen from
 *  has not been shown to do anything, and with a standard error near one
 *  percentage point on accuracy that happens easily.
 *
 *  `npm run experiment -- --only market`
 */
import { LEAGUES } from '../lib/config/leagues';
import { history, setOddsSource } from '../lib/providers/history';
import { backtestLeague, summarize } from '../lib/model/backtest';
import { BLEND, setBlend } from '../lib/model/blend';
import { FIT_DEFAULTS, setFitDefaults } from '../lib/model/dixon-coles';
import type { HistoricalMatch, LeagueId } from '../lib/types';

const WINDOWS: [string, Date, Date][] = [
  ['choose  24/25', new Date('2024-09-01'), new Date('2025-07-01')],
  ['confirm 25/26', new Date('2025-09-01'), new Date('2026-07-01')],
];

/** Match the app, which fits on five. */
const SEASONS = 5;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const only = arg('only');
  // `--odds single` trains and scores against one book's opening price, which
  // is the kind of market a live feed actually gives us.
  const oddsArg = arg('odds');
  if (oddsArg === 'single') setOddsSource('single');
  const data: { id: LeagueId; matches: HistoricalMatch[] }[] = [];
  for (const config of LEAGUES.filter((l) => l.csvDivision)) {
    process.stdout.write(`loading ${config.name}… `);
    data.push({ id: config.id, matches: await history(config.id, SEASONS) });
    console.log('ok');
  }

  const score = (from: Date, to: Date) => {
    const rows = data
      .flatMap((d) => backtestLeague(d.id, d.matches, { from }))
      .filter((r) => new Date(r.date) < to);
    return summarize('x', rows);
  };

  // A change to the fit has to be judged with the bookmaker blended out.
  // At its real weight the market carries most of the answer and swamps any
  // difference the fit makes, so a genuine improvement and a worthless one
  // both read as zero.
  const bare = process.argv.includes('--bare');
  if (bare) setBlend({ marketWeight: 0 });
  const baseBlend = { ...BLEND };
  const baseFit = { ...FIT_DEFAULTS };
  const reset = () => {
    setBlend(baseBlend);
    setFitDefaults(baseFit);
  };

  const baselines = WINDOWS.map(([, from, to]) => score(from, to));
  console.log(
    `\nbaseline (market ${bare ? 'blended out' : `= ${oddsArg === 'single' ? 'one book, opening' : 'all books averaged, opening'}`})`,
  );
  WINDOWS.forEach(([label], i) => {
    const b = baselines[i];
    const se = Math.sqrt(0.25 / b.matches) * 100;
    console.log(
      `  ${label}  n=${String(b.matches).padStart(5)}  acc ${(b.accuracy * 100).toFixed(2)}%  ` +
        `brier ${b.brier.toFixed(4)}  ll ${b.logLoss.toFixed(4)}  ` +
        `| market acc ${((b.baselineAccuracy ?? 0) * 100).toFixed(2)}% brier ${b.baselineBrier?.toFixed(4)}  (se ±${se.toFixed(2)}pp)`,
    );
  });

  const sweep = (
    name: string,
    values: (number | string)[],
    apply: (v: number | string) => void,
  ) => {
    if (only && only !== name) return;
    console.log(`\n=== ${name} ===`);
    console.log(
      '  value'.padEnd(16) +
        WINDOWS.map(([l]) => `${l} brier    Δ`.padStart(28)).join('') ,
    );
    for (const value of values) {
      reset();
      apply(value);
      const cells = WINDOWS.map(([, from, to], i) => {
        const m = score(from, to);
        const d = m.brier - baselines[i].brier;
        return (
          `${m.brier.toFixed(4)} ${(m.accuracy * 100).toFixed(1)}%`.padStart(17) +
          `${d >= 0 ? '+' : ''}${d.toFixed(4)}`.padStart(11)
        );
      });
      console.log(`  ${String(value)}`.padEnd(16) + cells.join(''));
    }
    reset();
  };

  sweep('teamhome', [Infinity, 60, 30, 15, 8, 4, 2], (v) =>
    setFitDefaults({ teamHomePrior: Number(v) }),
  );
  sweep('seasonbreak', [1, 0.92, 0.85, 0.75, 0.6, 0.45], (v) =>
    setFitDefaults({ seasonBreak: Number(v) }),
  );
  sweep('market', [0, 0.3, 0.45, 0.55, 0.65, 0.7, 0.75, 0.85, 1], (v) =>
    setBlend({ marketWeight: Number(v) }),
  );
  sweep('prior', [40, 26, 16, 10, 6], (v) => setFitDefaults({ prior: Number(v) }));
  sweep('decay', [0.0002, 0.0004, 0.0006, 0.0008, 0.0015, 0.003], (v) =>
    setFitDefaults({ decay: Number(v) }),
  );
  sweep('temperature', [0.85, 0.92, 1, 1.08, 1.15, 1.25], (v) =>
    setBlend({ temperature: Number(v) }),
  );

  reset();
}

main();
