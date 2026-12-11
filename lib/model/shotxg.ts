/** Expected goals for a single shot, from where it was struck and how.
 *
 *  A logistic model on distance and shooting angle to the goal, with flags for
 *  headers and for the situation the chance came from. The coefficients are
 *  fitted by `npm run fit:xg` on every shot in ESPN's commentary for the
 *  finished matches of this season, and the script prints its out-of-sample
 *  log loss beside the base rate so the fit can be checked rather than
 *  trusted. Penalties get the conversion rate measured in the same sample. */

import type { BodyPart, Situation } from '../providers/espn-centre';

const PITCH_LENGTH = 105;
const PITCH_WIDTH = 68;
const HALF_GOAL = 3.66;

export interface ShotGeometry {
  distance: number;
  angle: number;
}

/** Metres to the centre of the goal, and the angle the goal mouth subtends. */
export function geometry(x: number, y: number): ShotGeometry {
  const dx = Math.max(0.3, PITCH_LENGTH - (x / 100) * PITCH_LENGTH);
  const dy = Math.abs((y / 100) * PITCH_WIDTH - PITCH_WIDTH / 2);
  const distance = Math.hypot(dx, dy);
  let angle = Math.atan2(2 * HALF_GOAL * dx, dx * dx + dy * dy - HALF_GOAL * HALF_GOAL);
  if (angle < 0) angle += Math.PI;
  return { distance, angle };
}

export function features(shot: { x: number; y: number; body: BodyPart; situation: Situation }): number[] {
  const { distance, angle } = geometry(shot.x, shot.y);
  return [
    1,
    distance,
    angle,
    shot.body === 'head' ? 1 : 0,
    shot.situation === 'fast-break' ? 1 : 0,
    shot.situation === 'corner' ? 1 : 0,
    shot.situation === 'set-piece' ? 1 : 0,
    shot.situation === 'free-kick' ? 1 : 0,
  ];
}

export const FEATURE_NAMES = ['intercept', 'distance', 'angle', 'header', 'fastBreak', 'corner', 'setPiece', 'directFreeKick'];

/** Fitted coefficients, in FEATURE_NAMES order. See `scripts/fit-xg.ts`. */
export const XG_MODEL = {
  // Fitted 2026-12-11 on 812 finished matches across all seven competitions
  // (23,153 shots, 227 penalties), training on four fifths of the matches.
  // Held-out fifth: log loss 0.2747 against 0.3254 for the flat 10.5% base
  // rate, and by quintile of predicted xG it reads 2.8/4.8/7.0/10.2/26.2%
  // against 1.3/3.7/7.0/12.2/25.9% actually scored.
  coefficients: [-1.7878, -0.0739, 1.6288, -1.3517, 1.5053, 0.2765, 0.7707, -1.8769],
  penalty: 0.758,
  fittedOn: 18191,
  heldOutLogLoss: 0.2747,
  baseRateLogLoss: 0.3254,
};

export function shotXg(shot: { x: number; y: number; body: BodyPart; situation: Situation }): number {
  if (shot.situation === 'penalty') return XG_MODEL.penalty;
  const f = features(shot);
  const z = f.reduce((s, v, i) => s + v * XG_MODEL.coefficients[i], 0);
  const p = 1 / (1 + Math.exp(-z));
  return Math.max(0.005, Math.min(0.97, p));
}
