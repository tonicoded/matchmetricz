/** football-data.co.uk season CSVs: our training data.
 *
 *  Free, static, no key, and it carries both opening and closing odds plus shots and
 *  (in recent seasons) xG. We read whole seasons and keep them memoised, so a
 *  warm instance refits the model without touching the network. */

import type { HistoricalMatch, LeagueId } from '../types';
import { requireLeague } from '../config/leagues';
import { fetchText, memoize, soft } from './http';
import { teamKey } from './names';

const BASE = 'https://www.football-data.co.uk/mmz4281';

/** Which column block counts as "the market" when parsing. Production always
 *  reads the average; the experiment script switches it. */
let ODDS_SOURCE: 'average' | 'single' = 'average';
export function setOddsSource(source: 'average' | 'single') {
  ODDS_SOURCE = source;
}
export function oddsSource(): 'average' | 'single' {
  return ODDS_SOURCE;
}

/** "2627" for the 2026/27 season. */
export function seasonCode(startYear: number): string {
  const a = String(startYear % 100).padStart(2, '0');
  const b = String((startYear + 1) % 100).padStart(2, '0');
  return `${a}${b}`;
}

/** The season a date belongs to: European seasons roll over at the end of June. */
export function seasonOf(date: Date): number {
  return date.getUTCMonth() >= 6 ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
}

export function currentSeason(): number {
  return seasonOf(new Date());
}

/** Splits a CSV line, honouring quoted fields. */
function splitLine(line: string): string[] {
  const out: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        field += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      out.push(field);
      field = '';
    } else field += char;
  }
  out.push(field);
  return out;
}

function num(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** football-data writes dates as dd/mm/yy or dd/mm/yyyy. */
function parseDate(value: string | undefined, time: string | undefined): string | null {
  if (!value) return null;
  const parts = value.trim().split('/');
  if (parts.length !== 3) return null;
  const day = Number(parts[0]);
  const month = Number(parts[1]);
  let year = Number(parts[2]);
  if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(year)) return null;
  if (year < 100) year += year < 70 ? 2000 : 1900;
  const [hour, minute] = (time ?? '').split(':').map((n) => Number(n) || 0);
  return new Date(Date.UTC(year, month - 1, day, hour || 12, minute || 0)).toISOString();
}

export function parseSeasonCsv(csv: string, leagueId: LeagueId): HistoricalMatch[] {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) return [];
  // Strip a UTF-8 BOM, which the files carry.
  const header = splitLine(lines[0].replace(/^﻿/, '')).map((h) => h.trim());
  const index = (name: string) => header.indexOf(name);

  const iDate = index('Date');
  const iTime = index('Time');
  const iHome = index('HomeTeam');
  const iAway = index('AwayTeam');
  const iHg = index('FTHG');
  const iAg = index('FTAG');
  const iHxg = index('HxG');
  const iAxg = index('AxG');
  const iHs = index('HS');
  const iAs = index('AS');
  const iHst = index('HST');
  const iAst = index('AST');
  const iHc = index('HC');
  const iAc = index('AC');
  const iHr = index('HR');
  const iAr = index('AR');
  // Which price to treat as "the market".
  //
  // These are the plain columns, which football-data fills when the fixture
  // list is published; the C-prefixed twins are the closing price. Measured
  // over 6174 matches in three seasons, closing is sharper every time -- Avg
  // 0.5704 against 0.5720 Brier, Pinnacle 0.5657 against 0.5674 -- and the
  // two differ by more than two points in 48% of matches. Opening is the
  // honest one to train against, because hours before kick-off that is the
  // kind of price we can actually see.
  //
  // `Avg` is the average across every book, which is sharper than any single
  // one and sharper than what a live feed hands us. `setOddsSource('single')`
  // swaps it for one book's price so an experiment can ask what the model is
  // worth against a market it could really have.
  const preference = ODDS_SOURCE === 'single' ? ['B365', 'Avg', 'Max'] : ['Avg', 'B365', 'Max'];
  const pick = (suffix: string) => preference.map((b) => index(`${b}${suffix}`)).filter((i) => i >= 0);
  const oddsHome = pick('H');
  const oddsDraw = pick('D');
  const oddsAway = pick('A');

  if (iHome < 0 || iAway < 0 || iHg < 0 || iAg < 0) return [];

  const first = (row: string[], candidates: number[]) => {
    for (const i of candidates) {
      const value = num(row[i]);
      if (value && value > 1) return value;
    }
    return undefined;
  };

  const out: HistoricalMatch[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const row = splitLine(lines[i]);
    const homeGoals = num(row[iHg]);
    const awayGoals = num(row[iAg]);
    const date = parseDate(row[iDate], iTime >= 0 ? row[iTime] : undefined);
    const home = row[iHome]?.trim();
    const away = row[iAway]?.trim();
    if (homeGoals === undefined || awayGoals === undefined || !date || !home || !away) continue;
    out.push({
      leagueId,
      date,
      homeTeam: teamKey(home),
      awayTeam: teamKey(away),
      homeGoals,
      awayGoals,
      homeXg: iHxg >= 0 ? num(row[iHxg]) : undefined,
      awayXg: iAxg >= 0 ? num(row[iAxg]) : undefined,
      homeShots: iHs >= 0 ? num(row[iHs]) : undefined,
      awayShots: iAs >= 0 ? num(row[iAs]) : undefined,
      homeShotsOnTarget: iHst >= 0 ? num(row[iHst]) : undefined,
      awayShotsOnTarget: iAst >= 0 ? num(row[iAst]) : undefined,
      homeCorners: iHc >= 0 ? num(row[iHc]) : undefined,
      awayCorners: iAc >= 0 ? num(row[iAc]) : undefined,
      homeRed: iHr >= 0 ? num(row[iHr]) : undefined,
      awayRed: iAr >= 0 ? num(row[iAr]) : undefined,
      oddsHome: first(row, oddsHome),
      oddsDraw: first(row, oddsDraw),
      oddsAway: first(row, oddsAway),
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

async function loadSeason(leagueId: LeagueId, startYear: number): Promise<HistoricalMatch[]> {
  const config = requireLeague(leagueId);
  if (!config.csvDivision) return [];
  const code = seasonCode(startYear);
  const url = `${BASE}/${code}/${config.csvDivision}.csv`;
  // The current season changes after every matchday; finished ones never do.
  const live = startYear >= currentSeason();
  const csv = await fetchText(url, {
    source: `football-data.co.uk ${config.csvDivision} ${code}`,
    revalidate: live ? 21_600 : 604_800,
    timeoutMs: 20_000,
    headers: { accept: 'text/csv,*/*' },
  });
  return parseSeasonCsv(csv, leagueId);
}

/** Recent completed matches for a league, most recent last.
 *  `seasons` counts back from the current one; 3 is the model default. */
export async function history(leagueId: LeagueId, seasons = 3): Promise<HistoricalMatch[]> {
  const config = requireLeague(leagueId);
  if (!config.csvDivision) return [];
  const current = currentSeason();
  return memoize(`history:${leagueId}:${seasons}:${current}:${ODDS_SOURCE}`, 21_600, async () => {
    const years = Array.from({ length: seasons }, (_, i) => current - i);
    const loaded = await Promise.all(
      years.map((year) => soft(() => loadSeason(leagueId, year), [], `history ${leagueId} ${year}`)),
    );
    return loaded.flat().sort((a, b) => a.date.localeCompare(b.date));
  });
}

/** Every league's history at once — used for cross-league Elo. */
export async function allHistory(leagueIds: LeagueId[], seasons = 3): Promise<HistoricalMatch[]> {
  const loaded = await Promise.all(leagueIds.map((id) => soft(() => history(id, seasons), [], `history ${id}`)));
  return loaded.flat().sort((a, b) => a.date.localeCompare(b.date));
}
