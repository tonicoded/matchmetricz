/** Hits every external source once and reports what still works.
 *  Run before trusting a deploy: `npm run probe`. Exits non-zero on a failure
 *  of a source the app cannot work without. */

import { LEAGUES } from '../lib/config/leagues';
import { scoreboard, standings, matchSummary, news } from '../lib/providers/espn';
import { history, seasonCode, currentSeason } from '../lib/providers/history';
import { allNews, leagueNews } from '../lib/providers/news';
import { ratingsOn } from '../lib/providers/clubelo';

type Level = 'critical' | 'optional';
interface Result { name: string; level: Level; ok: boolean; detail: string; ms: number }

const results: Result[] = [];

async function probe(name: string, level: Level, run: () => Promise<string>) {
  const started = Date.now();
  try {
    const detail = await run();
    results.push({ name, level, ok: true, detail, ms: Date.now() - started });
  } catch (error) {
    results.push({ name, level, ok: false, detail: (error as Error).message, ms: Date.now() - started });
  }
}

async function main() {
  console.log(`MatchMetricz source probe — ${new Date().toISOString()}\n`);

  for (const config of LEAGUES) {
    await probe(`ESPN scoreboard · ${config.name}`, 'critical', async () => {
      const matches = await scoreboard(config.id);
      if (!matches.length) return 'reachable, no events in the current window';
      const first = matches[0];
      return `${matches.length} events — e.g. ${first.home.name} v ${first.away.name} (${first.state})`;
    });
  }

  await probe('ESPN standings · Eredivisie', 'critical', async () => {
    const table = await standings('eredivisie');
    if (!table) throw new Error('no standings payload');
    const rows = table.groups[0]?.rows ?? [];
    return `${rows.length} rows — leader ${rows[0]?.team.name} on ${rows[0]?.points} pts`;
  });

  await probe('ESPN summary (odds, H2H, form)', 'critical', async () => {
    for (const config of LEAGUES) {
      const matches = await scoreboard(config.id);
      if (!matches.length) continue;
      const summary = await matchSummary(config.id, matches[0].id);
      const bits = [
        summary.odds ? `odds ${summary.odds.home}/${summary.odds.draw}/${summary.odds.away}` : 'no odds',
        `${summary.h2h.length} H2H`,
        `${Object.keys(summary.form).length} form blocks`,
      ];
      return `${config.name}: ${bits.join(', ')}`;
    }
    throw new Error('no fixture available to summarise');
  });

  await probe('ESPN news', 'optional', async () => {
    const items = await news('premier-league', 5);
    return `${items.length} articles — ${items[0]?.title.slice(0, 60) ?? 'none'}`;
  });

  for (const config of LEAGUES.filter((l) => l.csvDivision)) {
    await probe(`football-data.co.uk · ${config.csvDivision}`, 'critical', async () => {
      const matches = await history(config.id, 1);
      if (!matches.length) throw new Error('parsed zero rows');
      const last = matches[matches.length - 1];
      const withOdds = matches.filter((m) => m.oddsHome).length;
      const withXg = matches.filter((m) => m.homeXg !== undefined).length;
      return `${matches.length} matches (${seasonCode(currentSeason())}), ${withOdds} with odds, ${withXg} with xG — last ${last.homeTeam} ${last.homeGoals}-${last.awayGoals} ${last.awayTeam}`;
    });
  }

  await probe('Google News RSS + publisher feeds', 'optional', async () => {
    const items = await allNews(20);
    const sources = [...new Set(items.map((i) => i.source))];
    return `${items.length} headlines from ${sources.length} sources: ${sources.slice(0, 6).join(', ')}`;
  });

  await probe('League news blend · Eredivisie', 'optional', async () => {
    const items = await leagueNews('eredivisie', 10);
    return `${items.length} headlines — ${items[0]?.title.slice(0, 60) ?? 'none'}`;
  });

  await probe('ClubElo', 'optional', async () => {
    const ratings = await ratingsOn();
    if (!ratings.size) throw new Error('empty rating table');
    return `${ratings.size} clubs rated — Ajax ${ratings.get('ajax')?.rating.toFixed(0) ?? 'n/a'}`;
  });

  console.log('');
  for (const result of results) {
    const mark = result.ok ? '  OK  ' : result.level === 'critical' ? ' FAIL ' : ' WARN ';
    console.log(`[${mark}] ${result.name.padEnd(42)} ${String(result.ms).padStart(5)}ms  ${result.detail}`);
  }

  const brokenCritical = results.filter((r) => !r.ok && r.level === 'critical');
  const brokenOptional = results.filter((r) => !r.ok && r.level === 'optional');
  console.log(
    `\n${results.filter((r) => r.ok).length}/${results.length} sources healthy` +
      (brokenOptional.length ? ` · ${brokenOptional.length} optional source(s) degraded` : ''),
  );
  if (brokenCritical.length) {
    console.error(`\nCRITICAL: ${brokenCritical.map((r) => r.name).join(', ')}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
