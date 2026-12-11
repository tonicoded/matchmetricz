/** Expected goals, read for what it says about luck.
 *
 *  football-data.co.uk carries a per-match xG figure from the 2026/27 season
 *  on. One season is too little to walk an xG-fitted model forward against,
 *  so it does not feed a prediction (see `HistoricalMatch.homeXg`). What it can
 *  already do honestly is describe: which clubs' results are running ahead of
 *  the chances they create and concede, and which are running behind.
 *
 *  Expected points turn a match's two xG figures into a result: treat each
 *  side's xG as a Poisson scoring rate, read the win/draw/loss chances off the
 *  joint distribution, and score them 3/1/0. */

import type { HistoricalMatch } from '../types';
import { readMatrix, scoreMatrix } from './poisson';
import { seasonOf } from '../providers/history';

export interface XgRow {
  teamId: string;
  played: number;
  points: number;
  expectedPoints: number;
  goalsFor: number;
  goalsAgainst: number;
  xgFor: number;
  xgAgainst: number;
}

export interface XgMatch {
  date: string;
  opponent: string;
  venue: 'H' | 'A';
  goalsFor: number;
  goalsAgainst: number;
  xgFor: number;
  xgAgainst: number;
}

export interface Underlying {
  teamId: string;
  /** Season to date. */
  season: XgRow | null;
  /** Most recent last. */
  recent: XgMatch[];
}

const xptsCache = new Map<string, { home: number; away: number }>();

/** Expected points for each side, given the two xG figures. */
export function expectedPoints(homeXg: number, awayXg: number): { home: number; away: number } {
  const key = `${homeXg.toFixed(2)}|${awayXg.toFixed(2)}`;
  const hit = xptsCache.get(key);
  if (hit) return hit;
  const read = readMatrix(scoreMatrix(homeXg, awayXg, 0), 1);
  const out = { home: 3 * read.home + read.draw, away: 3 * read.away + read.draw };
  if (xptsCache.size < 50_000) xptsCache.set(key, out);
  return out;
}

function withXg(m: HistoricalMatch): m is HistoricalMatch & { homeXg: number; awayXg: number } {
  return typeof m.homeXg === 'number' && typeof m.awayXg === 'number';
}

/** This season's matches that carry xG, before a date. */
function seasonMatches(matches: HistoricalMatch[], asOf: Date) {
  const season = seasonOf(asOf);
  const cutoff = asOf.getTime();
  return matches.filter(
    (m) => withXg(m) && new Date(m.date).getTime() < cutoff && seasonOf(new Date(m.date)) === season,
  ) as (HistoricalMatch & { homeXg: number; awayXg: number })[];
}

export function xgTable(matches: HistoricalMatch[], asOf = new Date()): XgRow[] {
  const rows = new Map<string, XgRow>();
  const row = (id: string) => {
    let r = rows.get(id);
    if (!r) {
      r = { teamId: id, played: 0, points: 0, expectedPoints: 0, goalsFor: 0, goalsAgainst: 0, xgFor: 0, xgAgainst: 0 };
      rows.set(id, r);
    }
    return r;
  };
  for (const m of seasonMatches(matches, asOf)) {
    const home = row(m.homeTeam);
    const away = row(m.awayTeam);
    const xp = expectedPoints(m.homeXg, m.awayXg);
    home.played += 1;
    away.played += 1;
    home.goalsFor += m.homeGoals;
    home.goalsAgainst += m.awayGoals;
    away.goalsFor += m.awayGoals;
    away.goalsAgainst += m.homeGoals;
    home.xgFor += m.homeXg;
    home.xgAgainst += m.awayXg;
    away.xgFor += m.awayXg;
    away.xgAgainst += m.homeXg;
    home.expectedPoints += xp.home;
    away.expectedPoints += xp.away;
    if (m.homeGoals > m.awayGoals) home.points += 3;
    else if (m.homeGoals < m.awayGoals) away.points += 3;
    else {
      home.points += 1;
      away.points += 1;
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.expectedPoints - a.expectedPoints || b.xgFor - b.xgAgainst - (a.xgFor - a.xgAgainst),
  );
}

export function underlying(matches: HistoricalMatch[], teamId: string, asOf = new Date(), window = 8): Underlying {
  const season = seasonMatches(matches, asOf);
  const mine = season.filter((m) => m.homeTeam === teamId || m.awayTeam === teamId);
  const table = xgTable(season, asOf);
  const recent: XgMatch[] = mine.slice(-window).map((m) => {
    const home = m.homeTeam === teamId;
    return {
      date: m.date,
      opponent: home ? m.awayTeam : m.homeTeam,
      venue: home ? 'H' : 'A',
      goalsFor: home ? m.homeGoals : m.awayGoals,
      goalsAgainst: home ? m.awayGoals : m.homeGoals,
      xgFor: home ? m.homeXg : m.awayXg,
      xgAgainst: home ? m.awayXg : m.homeXg,
    };
  });
  return { teamId, season: table.find((r) => r.teamId === teamId) ?? null, recent };
}

/** One short phrase for how a side's results compare with its chances. */
export function luckLabel(row: XgRow): { label: string; tone: 'up' | 'down' | 'flat' } {
  const perGame = row.played ? (row.points - row.expectedPoints) / row.played : 0;
  if (perGame > 0.35) return { label: 'Results well ahead of chances', tone: 'up' };
  if (perGame > 0.15) return { label: 'Results a little ahead of chances', tone: 'up' };
  if (perGame < -0.35) return { label: 'Results well behind chances', tone: 'down' };
  if (perGame < -0.15) return { label: 'Results a little behind chances', tone: 'down' };
  return { label: 'Results match the chances', tone: 'flat' };
}
