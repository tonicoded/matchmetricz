/** Walk-forward backtest across every league with CSV history.
 *  `npm run backtest -- --seasons 3 --from 2025-08-01` */

import { LEAGUES } from '../lib/config/leagues';
import { history } from '../lib/providers/history';
import { backtestLeague, summarize, calibration } from '../lib/model/backtest';
import type { BacktestRow } from '../lib/model/backtest';
import { BLEND, MODEL_VERSION } from '../lib/model/blend';

function arg(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

function pct(value: number | undefined): string {
  return value === undefined ? '    —' : `${(value * 100).toFixed(1)}%`.padStart(6);
}

async function main() {
  // Match what the app fits on, or the headline figure describes a model
  // nobody is running.
  const seasons = Number(arg('seasons', '5'));
  const from = new Date(arg('from', new Date(Date.now() - 400 * 86_400_000).toISOString().slice(0, 10)));

  console.log(`MatchMetricz backtest · model ${MODEL_VERSION}`);
  console.log(`Scoring matches from ${from.toISOString().slice(0, 10)}, ${seasons} seasons of history, weekly refit.\n`);

  const all: BacktestRow[] = [];
  const perLeague: { name: string; rows: BacktestRow[] }[] = [];

  for (const config of LEAGUES.filter((l) => l.csvDivision)) {
    process.stdout.write(`fitting ${config.name}… `);
    const started = Date.now();
    const matches = await history(config.id, seasons);
    const rows = backtestLeague(config.id, matches, { from });
    perLeague.push({ name: config.name, rows });
    all.push(...rows);
    console.log(`${rows.length} matches scored in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  }

  console.log('\n' + 'League'.padEnd(20) + 'N'.padStart(6) + '  1X2 acc'.padStart(10) + '  market'.padStart(9) + '  Brier'.padStart(8) + '  mkt Brier'.padStart(11) + '  logloss'.padStart(10));
  console.log('-'.repeat(76));
  for (const { name, rows } of perLeague) {
    const m = summarize(name, rows);
    console.log(
      name.padEnd(20) +
        String(m.matches).padStart(6) +
        '  ' + pct(m.accuracy) +
        '  ' + pct(m.baselineAccuracy) +
        '  ' + m.brier.toFixed(4).padStart(6) +
        '  ' + (m.baselineBrier?.toFixed(4) ?? '    —').padStart(9) +
        '  ' + m.logLoss.toFixed(4).padStart(8),
    );
  }
  console.log('-'.repeat(76));
  const overall = summarize('ALL', all);
  console.log(
    'All leagues'.padEnd(20) +
      String(overall.matches).padStart(6) +
      '  ' + pct(overall.accuracy) +
      '  ' + pct(overall.baselineAccuracy) +
      '  ' + overall.brier.toFixed(4).padStart(6) +
      '  ' + (overall.baselineBrier?.toFixed(4) ?? '—').padStart(9) +
      '  ' + overall.logLoss.toFixed(4).padStart(8),
  );

  console.log(`\nBenchmarks`);
  console.log(`  always pick the home side : ${pct(overall.alwaysHomeAccuracy)}`);
  console.log(`  always pick the favourite : ${pct(overall.baselineAccuracy)}  (bookmaker opening odds)`);
  console.log(`  MatchMetricz              : ${pct(overall.accuracy)}`);

  console.log(`\nCalibration (forecast probability vs how often it happened)`);
  for (const bin of calibration(all)) {
    const width = Math.round(bin.actual * 40);
    console.log(
      `  ${bin.bucket.padStart(8)}  predicted ${pct(bin.predicted)}  actual ${pct(bin.actual)}  n=${String(bin.count).padStart(5)}  ${'█'.repeat(width)}`,
    );
  }

  console.log(`\nBlend weights in force`);
  for (const [key, value] of Object.entries(BLEND)) console.log(`  ${key.padEnd(26)} ${value}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
