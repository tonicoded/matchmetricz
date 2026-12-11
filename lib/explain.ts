/** Turns a prediction into something a reader can follow.
 *
 *  Nothing in here produces a new number. Every figure is read off the
 *  prediction (or the score grid the prediction itself was read from), and the
 *  sentences only say in words what those figures already say. That keeps the
 *  plain-language summary from ever disagreeing with the charts beside it. */

import type { Prediction, PredictionFactor } from './types';

export type Outcome = 'home' | 'draw' | 'away';
export interface Probs {
  home: number;
  draw: number;
  away: number;
}
export interface Names {
  home: string;
  away: string;
}

const pc = (value: number, digits = 0) => `${(value * 100).toFixed(digits)}%`;

/** Which outcome the model calls. Ties go home, then away, then draw. */
export function callOf(p: Probs): Outcome {
  if (p.home >= p.draw && p.home >= p.away) return 'home';
  if (p.away >= p.draw && p.away >= p.home) return 'away';
  return 'draw';
}

export function outcomeName(outcome: Outcome, names: Names): string {
  return outcome === 'home' ? names.home : outcome === 'away' ? names.away : 'Draw';
}

/* ------------------------------------------------------------------ tiers */

export interface Tier {
  key: 'tossup' | 'slight' | 'favourite' | 'strong' | 'heavy';
  label: string;
  /** 1 to 5, for the gauge. */
  level: number;
  blurb: string;
}

/** How clear the call is, in words.
 *
 *  Read off the leading probability, which is the figure a reader actually
 *  sees. A 46% favourite in a three-way market is a lean, not a lock, and the
 *  label has to say so before the reader decides it is a lock on their own. */
export function tierOf(p: Probs): Tier {
  const lead = Math.max(p.home, p.draw, p.away);
  if (lead < 0.42)
    return { key: 'tossup', label: 'Toss-up', level: 1, blurb: 'No outcome stands out. Any of the three is live.' };
  if (lead < 0.52)
    return { key: 'slight', label: 'Slight edge', level: 2, blurb: 'One side leans ahead, but it loses this more often than it wins it.' };
  if (lead < 0.62)
    return { key: 'favourite', label: 'Favourite', level: 3, blurb: 'A clear favourite, with plenty of room for the other two results.' };
  if (lead < 0.75)
    return { key: 'strong', label: 'Strong favourite', level: 4, blurb: 'One result is expected. The upset is still roughly a one-in-three.' };
  return { key: 'heavy', label: 'Heavy favourite', level: 5, blurb: 'As one-sided as football gets. Upsets still happen about one time in five.' };
}

/** The headline: "Hamburg to win", or "A draw". */
export function verdictHeadline(p: Probs, names: Names): string {
  const call = callOf(p);
  return call === 'draw' ? 'A draw' : `${outcomeName(call, names)} to win`;
}

/** "about 1 in 8", for a probability a reader cannot feel as a percentage. */
export function oneIn(probability: number): string {
  if (!(probability > 0)) return 'never';
  const n = Math.round(1 / probability);
  return n <= 1 ? 'almost every time' : `about 1 in ${n}`;
}

/* --------------------------------------------------------------- summary */

const FACTOR_NOUN: Record<string, string> = {
  elo: 'long-run team strength (Elo)',
  form: 'recent form',
  venue: 'the home and away records',
  h2h: 'the head-to-head record',
  rest: 'days of rest',
  table: 'league position',
  market: 'the bookmakers’ prices',
};

/** Four or five sentences that say what the page says, in order. */
export function summarize(prediction: Prediction, names: Names): string[] {
  const out: string[] = [];
  const p = prediction.probabilities;
  const call = callOf(p);
  const tier = tierOf(p);

  const live = prediction.live;
  if (live) {
    const lp = live.probabilities;
    const lc = callOf(lp);
    out.push(
      `Live at ${live.minute}’ with the score ${live.score.home}–${live.score.away}: ${
        lc === 'draw' ? `a draw is now the likeliest result at ${pc(lp.draw)}` : `${outcomeName(lc, names)} now win this ${pc(lp[lc])} of the time`
      }, with ${live.minutesLeft} minutes left to play.`,
    );
  }

  const before = live ? 'Before kick-off, ' : '';
  if (call === 'draw') {
    out.push(
      `${before}${live ? 'a' : 'A'} draw was the single likeliest result at ${pc(p.draw)}, with ${names.home} on ${pc(p.home)} and ${names.away} on ${pc(p.away)}.`,
    );
  } else {
    const other: Outcome = call === 'home' ? 'away' : 'home';
    const verbs = live
      ? { tossup: 'shaded a very open match', slight: 'had a slight edge', favourite: 'were favourites', strong: 'were strong favourites', heavy: 'were heavy favourites' }
      : { tossup: 'shade a very open match', slight: 'have a slight edge', favourite: 'are favourites', strong: 'are strong favourites', heavy: 'are heavy favourites' };
    out.push(
      `${before}${outcomeName(call, names)} ${verbs[tier.key]}: ${pc(p[call])} to win, against ${pc(p[other])} for ${outcomeName(other, names)} and ${pc(p.draw)} for a draw.`,
    );
  }

  const top = prediction.topScorelines[0];
  if (top) {
    out.push(
      `The likeliest exact score is ${top.home}–${top.away} (${pc(top.probability, 0)}, ${oneIn(top.probability)}), with ${names.home} expected to score ${prediction.expectedGoals.home.toFixed(1)} goals and ${names.away} ${prediction.expectedGoals.away.toFixed(1)}.`,
    );
  }

  const over = prediction.over25;
  const btts = prediction.btts;
  const goals =
    over >= 0.55
      ? `Goals are expected: over 2.5 comes in ${pc(over)} of the time`
      : over <= 0.45
        ? `Expect a tight one: under 2.5 goals is ${pc(1 - over)} likely`
        : `Over or under 2.5 goals is close to a coin flip (${pc(over)} over)`;
  const both =
    btts >= 0.55
      ? `and both sides are likely to score (${pc(btts)}).`
      : btts <= 0.45
        ? `and at least one side is likely to keep a clean sheet (${pc(1 - btts)}).`
        : `and both teams scoring is about even (${pc(btts)}).`;
  out.push(`${goals}, ${both}`);

  const drivers = prediction.factors.filter((f) => f.key !== 'base' && Math.abs(f.impact) >= 0.005);
  if (drivers.length) {
    const lead = drivers.reduce((a, b) => (Math.abs(b.impact) > Math.abs(a.impact) ? b : a));
    const noun = FACTOR_NOUN[lead.key] ?? lead.label.toLowerCase();
    out.push(
      `After the base goals model, the biggest single influence is ${noun}, which moves ${names.home}’s chance ${lead.impact > 0 ? 'up' : 'down'} by ${Math.abs(lead.impact * 100).toFixed(1)} points.`,
    );
  }

  const edge = prediction.edge;
  if (edge) {
    const keys: Outcome[] = ['home', 'draw', 'away'];
    const widest = keys.reduce((a, b) => (Math.abs(edge[b]) > Math.abs(edge[a]) ? b : a));
    const gap = edge[widest];
    if (Math.abs(gap) < 0.03) {
      out.push('The model on its own and the bookmakers broadly agree on this one.');
    } else {
      const who = widest === 'draw' ? 'the draw' : outcomeName(widest, names);
      out.push(
        `On its own, the model rates ${who} ${Math.abs(gap * 100).toFixed(1)} points ${gap > 0 ? 'higher' : 'lower'} than the bookmakers do. The final figure leans mostly on the market, which has proven the sharper of the two.`,
      );
    }
  } else {
    out.push('No bookmaker price is published yet, so every figure here is the model alone.');
  }

  return out;
}

/* ------------------------------------------------------------- waterfall */

export interface Step {
  key: string;
  label: string;
  /** What this input is, in one line. Static per input. */
  what: string;
  /** What it says about this fixture. From the engine. */
  detail?: string;
  from: number;
  to: number;
  kind: 'start' | 'step' | 'remainder' | 'end';
}

export const FACTOR_WHAT: Record<string, string> = {
  base: 'Goals each side scores and concedes, fitted on five seasons of league results.',
  elo: 'Long-run strength from every result, comparable across leagues.',
  form: 'Points per game over the last six, the most recent counting double.',
  venue: 'How the hosts do at home against how the visitors do away.',
  h2h: 'Past meetings between these two, older ones faded out.',
  rest: 'Days since each side last played.',
  table: 'Where both sides sit in the league right now.',
  market: 'Bookmaker prices with their margin removed, blended in.',
};

/** The home side's win chance, built up one input at a time.
 *
 *  Each factor's impact is measured by ablation, so they are not perfectly
 *  additive: inputs interact a little. Rather than nudge any bar to make the
 *  sum come out, the gap is shown as its own step, so the chart lands exactly
 *  on the published number and says why. */
export function waterfall(prediction: Prediction): Step[] {
  const steps: Step[] = [];
  let value = 1 / 3;
  steps.push({
    key: 'start',
    label: 'Starting point',
    what: 'Knowing nothing, each of the three results is one in three.',
    from: value,
    to: value,
    kind: 'start',
  });

  const ordered: PredictionFactor[] = [
    ...prediction.factors.filter((f) => f.key === 'base'),
    ...prediction.factors.filter((f) => f.key !== 'base'),
  ];
  for (const factor of ordered) {
    const next = value + factor.impact;
    steps.push({
      key: factor.key,
      label: factor.label,
      what: FACTOR_WHAT[factor.key] ?? '',
      detail: factor.detail,
      from: value,
      to: next,
      kind: 'step',
    });
    value = next;
  }

  const final = prediction.probabilities.home;
  if (Math.abs(final - value) >= 0.001) {
    steps.push({
      key: 'remainder',
      label: 'Inputs combined',
      what: 'Inputs overlap slightly, so single effects do not add up exactly. This closes the gap.',
      from: value,
      to: final,
      kind: 'remainder',
    });
  }

  steps.push({ key: 'end', label: 'Final win chance', what: '', from: final, to: final, kind: 'end' });
  return steps;
}

/* ------------------------------------------------------------ goal grids */

export interface GoalBreakdown {
  /** grid[h][a] for 0..size-1 each way. */
  grid: number[][];
  max: number;
  /** Total goals in the match: 0, 1, … , `${n}+`. */
  totals: { label: string; goals: number; probability: number }[];
  regions: Probs;
}

export function goalBreakdown(full: number[][], size = 6, totalsCap = 6): GoalBreakdown {
  const grid: number[][] = [];
  let max = 0;
  for (let h = 0; h < size; h += 1) {
    grid[h] = [];
    for (let a = 0; a < size; a += 1) {
      const value = full[h]?.[a] ?? 0;
      grid[h][a] = value;
      if (value > max) max = value;
    }
  }

  const totals = Array.from({ length: totalsCap + 1 }, (_, goals) => ({
    label: goals === totalsCap ? `${goals}+` : String(goals),
    goals,
    probability: 0,
  }));
  const regions = { home: 0, draw: 0, away: 0 };
  for (let h = 0; h < full.length; h += 1) {
    for (let a = 0; a < full[h].length; a += 1) {
      const value = full[h][a];
      totals[Math.min(totalsCap, h + a)].probability += value;
      if (h > a) regions.home += value;
      else if (h === a) regions.draw += value;
      else regions.away += value;
    }
  }
  return { grid, max, totals, regions };
}
