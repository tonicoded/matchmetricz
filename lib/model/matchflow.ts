/** The story of a match, minute by minute: win probability, the xG race,
 *  momentum and whether the result matched the chances.
 *
 *  Everything is derived from the shot and event feed plus the pre-match
 *  prediction. The win-probability line is the in-play model replayed at
 *  every minute with the score and red cards as they stood then, anchored to
 *  the pre-match call exactly as the live panel is. */

import type { Prediction } from '../types';
import type { MatchCentre, Shot, Side } from '../providers/espn-centre';
import { inPlay } from './inplay';
import { anchor } from './engine';
import { shotXg } from './shotxg';

type Probs = { home: number; draw: number; away: number };

export interface FlowPoint {
  minute: number;
  probabilities: Probs;
  score: { home: number; away: number };
}

export interface XgStep {
  minute: number;
  home: number;
  away: number;
}

export interface MatchFlow {
  shots: Shot[];
  xg: { home: number; away: number };
  xgOnTarget: { home: number; away: number };
  bigChances: { home: number; away: number };
  /** Cumulative xG after each shot, starting at 0-0. */
  xgRace: XgStep[];
  winProbability: FlowPoint[];
  /** Per-minute pressure, home positive, away negative. */
  momentum: number[];
  /** Chance of each result given only the chances both sides created. */
  deserved: Probs;
  /** Expected points from the chances. */
  xpts: { home: number; away: number };
  end: number;
  finished: boolean;
}

/** Goal distribution from a list of independent shot probabilities. */
export function goalsDistribution(xgs: number[], cap = 12): number[] {
  let dist = [1];
  for (const p of xgs) {
    const next = new Array(Math.min(cap, dist.length) + 1).fill(0);
    for (let k = 0; k < dist.length; k += 1) {
      next[k] += dist[k] * (1 - p);
      next[Math.min(cap, k + 1)] += dist[k] * p;
    }
    dist = next;
  }
  return dist;
}

export function resultFromChances(home: number[], away: number[]): Probs {
  const h = goalsDistribution(home);
  const a = goalsDistribution(away);
  let pHome = 0;
  let pDraw = 0;
  let pAway = 0;
  for (let i = 0; i < h.length; i += 1) {
    for (let j = 0; j < a.length; j += 1) {
      const p = h[i] * a[j];
      if (i > j) pHome += p;
      else if (i === j) pDraw += p;
      else pAway += p;
    }
  }
  return { home: pHome, draw: pDraw, away: pAway };
}

export function matchFlow(
  centre: MatchCentre,
  prediction: Prediction,
  options: { finished: boolean; currentMinute?: number; finalScore?: { home: number; away: number } },
): MatchFlow {
  const shots = centre.shots.map((s) => ({ ...s, xg: shotXg(s) })).sort((a, b) => a.minute - b.minute);
  const sum = (side: Side, pick: (s: Shot) => boolean = () => true) =>
    shots.filter((s) => s.side === side && pick(s)).reduce((t, s) => t + s.xg, 0);
  const xg = { home: sum('home'), away: sum('away') };
  const xgOnTarget = {
    home: sum('home', (s) => s.outcome === 'goal' || s.outcome === 'saved'),
    away: sum('away', (s) => s.outcome === 'goal' || s.outcome === 'saved'),
  };
  const bigChances = {
    home: shots.filter((s) => s.side === 'home' && s.xg >= 0.3).length,
    away: shots.filter((s) => s.side === 'away' && s.xg >= 0.3).length,
  };

  const xgRace: XgStep[] = [{ minute: 0, home: 0, away: 0 }];
  let rh = 0;
  let ra = 0;
  for (const s of shots) {
    if (s.side === 'home') rh += s.xg;
    else ra += s.xg;
    xgRace.push({ minute: s.minute, home: rh, away: ra });
  }

  const lastEvent = Math.max(centre.lastMinute, ...shots.map((s) => s.minute), 0);
  const end = options.finished ? Math.max(90, lastEvent) : Math.max(1, options.currentMinute ?? lastEvent);

  // --- win probability, minute by minute ---
  const goals = centre.events.filter((e) => e.score).sort((a, b) => a.minute - b.minute);
  const reds = centre.events.filter((e) => e.kind === 'red' && e.side).sort((a, b) => a.minute - b.minute);
  const stateAt = (minute: number) => {
    let score = { home: 0, away: 0 };
    for (const g of goals) if (g.minute <= minute && g.score) score = g.score;
    const red = { home: 0, away: 0 };
    for (const r of reds) if (r.minute <= minute) red[r.side!] += 1;
    return { score, red };
  };
  const lh = prediction.expectedGoals.home;
  const la = prediction.expectedGoals.away;
  const atKickoff = inPlay(lh, la, { minute: 0, score: { home: 0, away: 0 } }).probabilities;
  const prior = prediction.probabilities;
  const probAt = (minute: number): FlowPoint => {
    const { score, red } = stateAt(minute);
    const now = inPlay(lh, la, { minute, period: minute > 45 ? 2 : 1, score, redCards: red }).probabilities;
    return { minute, probabilities: anchor(now, atKickoff, prior), score };
  };
  const minutes = new Set<number>();
  for (let m = 0; m <= Math.floor(end); m += 1) minutes.add(m);
  // Either side of every goal and dismissal, so the line jumps where it should.
  for (const e of [...goals, ...reds]) {
    minutes.add(Math.max(0, e.minute - 0.01));
    minutes.add(e.minute);
  }
  const winProbability = [...minutes]
    .filter((m) => m <= end)
    .sort((a, b) => a - b)
    .map(probAt);
  if (options.finished && options.finalScore) {
    const f = options.finalScore;
    winProbability.push({
      minute: end,
      score: f,
      probabilities: { home: f.home > f.away ? 1 : 0, draw: f.home === f.away ? 1 : 0, away: f.away > f.home ? 1 : 0 },
    });
  }

  // --- momentum ---
  const raw = new Array(Math.ceil(end) + 1).fill(0);
  for (const s of shots) {
    const i = Math.min(raw.length - 1, Math.floor(s.minute));
    raw[i] += (s.side === 'home' ? 1 : -1) * (0.35 + s.xg * 2.5);
  }
  for (const c of centre.corners) {
    const i = Math.min(raw.length - 1, Math.floor(c.minute));
    raw[i] += (c.side === 'home' ? 1 : -1) * 0.3;
  }
  // Exponential smoothing over the preceding minutes: pressure builds and fades.
  const momentum: number[] = [];
  let level = 0;
  for (let i = 0; i < raw.length; i += 1) {
    level = level * 0.72 + raw[i];
    momentum.push(level);
  }

  const deserved = resultFromChances(
    shots.filter((s) => s.side === 'home').map((s) => s.xg),
    shots.filter((s) => s.side === 'away').map((s) => s.xg),
  );

  return {
    shots,
    xg,
    xgOnTarget,
    bigChances,
    xgRace,
    winProbability,
    momentum,
    deserved,
    xpts: { home: 3 * deserved.home + deserved.draw, away: 3 * deserved.away + deserved.draw },
    end,
    finished: options.finished,
  };
}
