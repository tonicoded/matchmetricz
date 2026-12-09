/** In-play probabilities.
 *
 *  Once a match is under way, the score and the clock are worth far more than
 *  anything the pre-match model knew. This module conditions on them.
 *
 *  Nothing here is fitted. Given the two sides' goal rates, the remaining
 *  goals over the minutes that are left are Poisson with those rates scaled
 *  by the fraction of the match still to play, and the final score is the
 *  current score plus that. The only estimated inputs are the red-card
 *  multipliers, and those are measured from our own training data rather
 *  than borrowed.
 *
 *  Because it is conditioning rather than forecasting, there is no backtest
 *  number to quote: a model that is told it is 2-0 up with ten minutes left
 *  is not being clever, it is being told the answer. What matters is that
 *  the arithmetic is right, which the tests check.
 */

import { poissonPmf } from './poisson';

/** Regulation time. Stoppage is handled by ALLOWANCE below. */
const REGULATION = 90;

/** Typical added time across both halves. Without it a match on 90:00 would
 *  be treated as over, and injury-time goals are not rare enough to ignore. */
const ALLOWANCE = 4;

/** Measured over 1,047 one-sided dismissals in our own training data
 *  (scripts/probe-reds.ts): a side reduced to ten men scores 0.70x and
 *  concedes 1.30x as often.
 *
 *  That is a whole-match average, so it mixes the card's effect with the fact
 *  that a side already under pressure is likelier to be sent off. We apply it
 *  to the remaining minutes only, which is the conservative reading — the
 *  true effect on the time left is larger. */
export const RED_CARD = { scoring: 0.704, conceding: 1.298 };

const MAX_REMAINING = 8;

export interface LiveState {
  minute: number;
  score: { home: number; away: number };
  redCards?: { home: number; away: number };
  /** 1 first half, 2 second half, 3+ extra time. */
  period?: number;
}

export interface LiveResult {
  probabilities: { home: number; draw: number; away: number };
  /** Expected *final* score, current goals included. */
  expectedFinal: { home: number; away: number };
  /** Goals still expected from here. */
  remainingGoals: { home: number; away: number };
  minutesLeft: number;
  topScorelines: { home: number; away: number; probability: number }[];
}

/** How much of the match is still to be played, as a fraction of 90. */
export function remainingFraction(minute: number, period = 2): number {
  if (!Number.isFinite(minute) || minute <= 0) return 1;
  // Extra time is a different game length; treat anything past the second
  // half as a short fixed remainder rather than pretending it is regulation.
  const full = period > 2 ? 120 : REGULATION;
  const left = full + ALLOWANCE - minute;
  return Math.min(1, Math.max(0, left / REGULATION));
}

/** Red-card multipliers for each side's scoring rate. */
function dismissalEffect(reds: { home: number; away: number }) {
  // Two dismissals hurt more than one, but not twice as much — the second
  // red is applied at a softened rate rather than squared.
  const scale = (count: number, factor: number) =>
    count <= 0 ? 1 : factor * Math.pow(factor, Math.max(0, count - 1) * 0.5);

  return {
    home: scale(reds.home, RED_CARD.scoring) * scale(reds.away, RED_CARD.conceding),
    away: scale(reds.away, RED_CARD.scoring) * scale(reds.home, RED_CARD.conceding),
  };
}

/**
 * Final-outcome probabilities for a match in progress.
 *
 * @param lambdaHome full-match expected goals for the home side
 * @param lambdaAway full-match expected goals for the away side
 */
export function inPlay(lambdaHome: number, lambdaAway: number, state: LiveState): LiveResult {
  const fraction = remainingFraction(state.minute, state.period);
  const reds = state.redCards ?? { home: 0, away: 0 };
  const effect = dismissalEffect(reds);

  const remHome = Math.max(0, lambdaHome * fraction * effect.home);
  const remAway = Math.max(0, lambdaAway * fraction * effect.away);

  // The Dixon-Coles low-score correction is deliberately not applied here.
  // It was fitted on full matches, and there is no reason to believe the same
  // dependence holds over an arbitrary remaining slice of one.
  const homeGoals = Array.from({ length: MAX_REMAINING + 1 }, (_, i) => poissonPmf(i, remHome));
  const awayGoals = Array.from({ length: MAX_REMAINING + 1 }, (_, i) => poissonPmf(i, remAway));

  let home = 0;
  let draw = 0;
  let away = 0;
  const scorelines: { home: number; away: number; probability: number }[] = [];

  for (let i = 0; i <= MAX_REMAINING; i += 1) {
    for (let j = 0; j <= MAX_REMAINING; j += 1) {
      const probability = homeGoals[i] * awayGoals[j];
      if (probability <= 0) continue;
      const finalHome = state.score.home + i;
      const finalAway = state.score.away + j;
      if (finalHome > finalAway) home += probability;
      else if (finalHome < finalAway) away += probability;
      else draw += probability;
      scorelines.push({ home: finalHome, away: finalAway, probability });
    }
  }

  // The truncated grid loses a sliver of mass; put it back proportionally so
  // the three outcomes sum to exactly one.
  const total = home + draw + away;
  const norm = total > 0 ? 1 / total : 0;

  scorelines.sort((a, b) => b.probability - a.probability);

  return {
    probabilities: { home: home * norm, draw: draw * norm, away: away * norm },
    expectedFinal: {
      home: state.score.home + remHome,
      away: state.score.away + remAway,
    },
    remainingGoals: { home: remHome, away: remAway },
    minutesLeft: Math.round(fraction * REGULATION),
    topScorelines: scorelines.slice(0, 5).map((s) => ({ ...s, probability: s.probability * norm })),
  };
}
