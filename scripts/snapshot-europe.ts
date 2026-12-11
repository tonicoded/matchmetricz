/** Stores finished seasons of European results in data/europe-results.json.
 *  Run each summer, once the season is over:
 *  `npm run snapshot:europe -- --seasons 4` */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fetchResults, parseScoreboard, type CupResult } from '../lib/providers/europe';

/** `--raw <dir>` reads scoreboard payloads saved as `<slug>_<yyyymm>.json`
 *  instead of fetching, for when ESPN turns away Node's own HTTP client. */
function fromRaw(dir: string): CupResult[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => parseScoreboard(JSON.parse(readFileSync(join(dir, f), 'utf8')), f.slice(0, f.lastIndexOf('_'))));
}

async function main() {
  const i = process.argv.indexOf('--seasons');
  const seasons = i >= 0 ? Number(process.argv[i + 1]) : 4;
  const now = new Date();
  // Up to the 1st of June just gone: the last finished season.
  const endYear = now.getUTCMonth() >= 5 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const until = new Date(Date.UTC(endYear, 5, 1));
  const from = new Date(Date.UTC(endYear - seasons, 5, 1));
  const r = process.argv.indexOf('--raw');
  const fetched = r >= 0 ? fromRaw(process.argv[r + 1]) : await fetchResults(from, new Date(until.getTime() - 1));
  const rows = fetched
    .filter((x) => x.date >= from.toISOString())
    .filter((x) => x.date < until.toISOString())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((x) => [x.date, x.homeTeam, x.awayTeam, x.homeGoals, x.awayGoals, x.competition, x.id]);
  const unique = [...new Map(rows.map((r) => [r[6], r])).values()];
  writeFileSync('data/europe-results.json', JSON.stringify({ until: until.toISOString(), rows: unique }));
  console.log(`${unique.length} results from ${from.toISOString().slice(0, 10)} to ${until.toISOString().slice(0, 10)}`);
}
main();
