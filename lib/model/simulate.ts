/** Season simulator.
 *
 *  Plays the rest of a league season thousands of times and counts where each
 *  club finishes. Every remaining fixture gets the same prediction a match
 *  page would show, minus the bookmaker (nobody prices a fixture in April
 *  yet), and a scoreline is drawn from its full score distribution so goal
 *  difference breaks ties the way it does in a real table.
 *
 *  The table and the fixture list come from one source -- the season's own
 *  results file -- so a match can never be counted as both played and still
 *  to come. A double round robin is what every league we cover plays, so the
 *  remaining fixtures are simply every home-and-away pairing not yet in it. */

import type { HistoricalMatch, LeagueId } from '../types';
import { scoreMatrix } from './poisson';
import { predictFrom, type PredictionContext } from './engine';
import { seasonOf } from '../providers/history';

export interface SimTeam {
  teamId: string;
  played: number;
  points: number;
  goalDifference: number;
  goalsFor: number;
  /** Mean final points across the runs. */
  expectedPoints: number;
  /** positions[i] = share of runs finishing (i + 1)th. */
  positions: number[];
  /** Mean finishing position. */
  expectedRank: number;
  title: number;
  top: number;
  relegation: number;
}

export interface SeasonSimulation {
  runs: number;
  remaining: number;
  played: number;
  teams: SimTeam[];
  zones: { top: number; relegation: number };
  /** Matchdays' worth of games left, roughly. */
  roundsLeft: number;
  generatedAt: string;
}

interface Row {
  teamId: string;
  played: number;
  points: number;
  gd: number;
  gf: number;
}

/** Seeded PRNG so a cached simulation and a fresh one agree to the digit. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cumulative score distribution, flattened, for inverse-CDF sampling. */
function sampler(grid: number[][]) {
  const cells: { h: number; a: number }[] = [];
  const cumulative: number[] = [];
  let total = 0;
  for (let h = 0; h < grid.length; h += 1) {
    for (let a = 0; a < grid[h].length; a += 1) {
      const p = grid[h][a];
      if (p < 1e-7) continue;
      total += p;
      cells.push({ h, a });
      cumulative.push(total);
    }
  }
  return (u: number) => {
    const target = u * total;
    let lo = 0;
    let hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return cells[lo];
  };
}

/** The table so far and the fixtures still to play, from one season's results. */
export function seasonState(matches: HistoricalMatch[], asOf: Date) {
  const season = seasonOf(asOf);
  const played = matches.filter((m) => seasonOf(new Date(m.date)) === season && new Date(m.date) < asOf);
  const rows = new Map<string, Row>();
  const seen = new Set<string>();
  const row = (id: string) => {
    let r = rows.get(id);
    if (!r) {
      r = { teamId: id, played: 0, points: 0, gd: 0, gf: 0 };
      rows.set(id, r);
    }
    return r;
  };
  for (const m of played) {
    const home = row(m.homeTeam);
    const away = row(m.awayTeam);
    apply(home, away, m.homeGoals, m.awayGoals);
    seen.add(`${m.homeTeam}|${m.awayTeam}`);
  }
  const ids = [...rows.keys()];
  const remaining: { home: string; away: string }[] = [];
  for (const home of ids) {
    for (const away of ids) {
      if (home !== away && !seen.has(`${home}|${away}`)) remaining.push({ home, away });
    }
  }
  return { rows, remaining, played: played.length };
}

function apply(home: Row, away: Row, hg: number, ag: number) {
  home.played += 1;
  away.played += 1;
  home.gf += hg;
  away.gf += ag;
  home.gd += hg - ag;
  away.gd += ag - hg;
  if (hg > ag) home.points += 3;
  else if (hg < ag) away.points += 3;
  else {
    home.points += 1;
    away.points += 1;
  }
}

export function simulateSeason(
  context: PredictionContext,
  options: {
    leagueId: LeagueId;
    asOf?: Date;
    runs?: number;
    zones: { top: number; relegation: number };
  },
): SeasonSimulation | null {
  const asOf = options.asOf ?? new Date();
  const runs = options.runs ?? 10_000;
  const { rows, remaining, played } = seasonState(context.matches, asOf);
  const teamIds = [...rows.keys()];
  const n = teamIds.length;
  // Too early (no table yet) or nothing to simulate: say nothing.
  if (n < 4 || played === 0) return null;

  const index = new Map(teamIds.map((id, i) => [id, i]));
  const fixtures = remaining.map((f) => {
    const prediction = predictFrom(context, {
      leagueId: options.leagueId,
      matchId: `${f.home}-${f.away}`,
      kickoff: asOf,
      homeId: f.home,
      awayId: f.away,
      frozen: false,
    });
    const grid = scoreMatrix(prediction.expectedGoals.home, prediction.expectedGoals.away, context.fit.rho).grid;
    return { h: index.get(f.home)!, a: index.get(f.away)!, draw: sampler(grid) };
  });

  const basePoints = teamIds.map((id) => rows.get(id)!.points);
  const baseGd = teamIds.map((id) => rows.get(id)!.gd);
  const baseGf = teamIds.map((id) => rows.get(id)!.gf);

  const positionCounts = teamIds.map(() => new Array<number>(n).fill(0));
  const pointsSum = new Array<number>(n).fill(0);
  const random = mulberry32(0x5eed + played * 7919 + n);

  const points = new Array<number>(n);
  const gd = new Array<number>(n);
  const gf = new Array<number>(n);
  const tie = new Array<number>(n);
  const order = teamIds.map((_, i) => i);

  for (let run = 0; run < runs; run += 1) {
    for (let i = 0; i < n; i += 1) {
      points[i] = basePoints[i];
      gd[i] = baseGd[i];
      gf[i] = baseGf[i];
      tie[i] = random();
    }
    for (const f of fixtures) {
      const { h, a } = f.draw(random());
      gf[f.h] += h;
      gf[f.a] += a;
      gd[f.h] += h - a;
      gd[f.a] += a - h;
      if (h > a) points[f.h] += 3;
      else if (h < a) points[f.a] += 3;
      else {
        points[f.h] += 1;
        points[f.a] += 1;
      }
    }
    order.sort((x, y) => points[y] - points[x] || gd[y] - gd[x] || gf[y] - gf[x] || tie[y] - tie[x]);
    for (let pos = 0; pos < n; pos += 1) {
      const team = order[pos];
      positionCounts[team][pos] += 1;
      pointsSum[team] += points[team];
    }
  }

  const { top, relegation } = options.zones;
  const teams: SimTeam[] = teamIds.map((id, i) => {
    const positions = positionCounts[i].map((c) => c / runs);
    const row = rows.get(id)!;
    return {
      teamId: id,
      played: row.played,
      points: row.points,
      goalDifference: row.gd,
      goalsFor: row.gf,
      expectedPoints: pointsSum[i] / runs,
      positions,
      expectedRank: positions.reduce((s, p, pos) => s + p * (pos + 1), 0),
      title: positions[0],
      top: positions.slice(0, top).reduce((s, p) => s + p, 0),
      relegation: relegation > 0 ? positions.slice(n - relegation).reduce((s, p) => s + p, 0) : 0,
    };
  });
  teams.sort((a, b) => a.expectedRank - b.expectedRank);

  const gamesPerRound = Math.floor(n / 2);
  return {
    runs,
    remaining: remaining.length,
    played,
    teams,
    zones: options.zones,
    roundsLeft: gamesPerRound ? Math.ceil(remaining.length / gamesPerRound) : 0,
    generatedAt: new Date().toISOString(),
  };
}
