/** Scoreline mathematics.
 *
 *  Everything the app says about a match — 1X2, the predicted score, over/under
 *  and BTTS — is read off one joint distribution over scorelines, so the numbers
 *  can never contradict each other. */

import type { Scoreline } from '../types';

export const MAX_GOALS = 10;

const LOG_FACTORIAL: number[] = [0];
for (let i = 1; i <= MAX_GOALS + 1; i += 1) LOG_FACTORIAL[i] = LOG_FACTORIAL[i - 1] + Math.log(i);

export function poissonPmf(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  return Math.exp(k * Math.log(lambda) - lambda - LOG_FACTORIAL[k]);
}

/** Dixon-Coles low-score dependence correction.
 *
 *  Independent Poisson under-predicts 0-0 and 1-1 and over-predicts 1-0 and
 *  0-1. Tau nudges those four cells; rho is fitted per league. */
export function tau(homeGoals: number, awayGoals: number, lh: number, la: number, rho: number): number {
  if (homeGoals === 0 && awayGoals === 0) return 1 - lh * la * rho;
  if (homeGoals === 0 && awayGoals === 1) return 1 + lh * rho;
  if (homeGoals === 1 && awayGoals === 0) return 1 + la * rho;
  if (homeGoals === 1 && awayGoals === 1) return 1 - rho;
  return 1;
}

export interface ScoreMatrix {
  /** grid[h][a] = P(home scores h, away scores a). Rows sum with columns to 1. */
  grid: number[][];
  lambdaHome: number;
  lambdaAway: number;
}

export function scoreMatrix(lambdaHome: number, lambdaAway: number, rho = 0): ScoreMatrix {
  const lh = Math.max(0.03, Math.min(7, lambdaHome));
  const la = Math.max(0.03, Math.min(7, lambdaAway));
  const grid: number[][] = [];
  let total = 0;
  for (let h = 0; h <= MAX_GOALS; h += 1) {
    grid[h] = [];
    const ph = poissonPmf(h, lh);
    for (let a = 0; a <= MAX_GOALS; a += 1) {
      const value = Math.max(0, ph * poissonPmf(a, la) * tau(h, a, lh, la, rho));
      grid[h][a] = value;
      total += value;
    }
  }
  // The tau correction and the truncated tail both cost a little mass.
  if (total > 0) {
    for (let h = 0; h <= MAX_GOALS; h += 1) {
      for (let a = 0; a <= MAX_GOALS; a += 1) grid[h][a] /= total;
    }
  }
  return { grid, lambdaHome: lh, lambdaAway: la };
}

export interface MatrixReadout {
  home: number;
  draw: number;
  away: number;
  over25: number;
  under25: number;
  btts: number;
  topScorelines: Scoreline[];
  mostLikely: { home: number; away: number };
  expectedGoals: { home: number; away: number };
}

export function readMatrix(matrix: ScoreMatrix, topN = 5): MatrixReadout {
  const { grid } = matrix;
  let home = 0;
  let draw = 0;
  let away = 0;
  let over25 = 0;
  let btts = 0;
  const cells: Scoreline[] = [];

  for (let h = 0; h < grid.length; h += 1) {
    for (let a = 0; a < grid[h].length; a += 1) {
      const p = grid[h][a];
      if (p <= 0) continue;
      if (h > a) home += p;
      else if (h === a) draw += p;
      else away += p;
      if (h + a > 2.5) over25 += p;
      if (h > 0 && a > 0) btts += p;
      cells.push({ home: h, away: a, probability: p });
    }
  }

  cells.sort((x, y) => y.probability - x.probability);
  const topScorelines = cells.slice(0, topN);

  return {
    home,
    draw,
    away,
    over25,
    under25: 1 - over25,
    btts,
    topScorelines,
    mostLikely: { home: topScorelines[0]?.home ?? 0, away: topScorelines[0]?.away ?? 0 },
    expectedGoals: { home: matrix.lambdaHome, away: matrix.lambdaAway },
  };
}

/* --------------------------------------------------- probability utilities */

export function normalize(values: number[]): number[] {
  const total = values.reduce((sum, v) => sum + Math.max(0, v), 0);
  if (total <= 0) return values.map(() => 1 / values.length);
  return values.map((v) => Math.max(0, v) / total);
}

const EPS = 1e-9;

/** Blends probability vectors in log space — the standard way to pool opinions
 *  without the averaged result drifting towards the middle. */
export function logPool(vectors: number[][], weights: number[]): number[] {
  const length = vectors[0].length;
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  if (totalWeight <= 0) return normalize(vectors[0]);
  const out = new Array<number>(length).fill(0);
  for (let i = 0; i < vectors.length; i += 1) {
    const w = weights[i] / totalWeight;
    if (w <= 0) continue;
    for (let j = 0; j < length; j += 1) out[j] += w * Math.log(Math.max(EPS, vectors[i][j]));
  }
  return normalize(out.map(Math.exp));
}

/** Multiclass Brier score: the mean squared error of a probability forecast. */
export function brier(probabilities: number[], outcomeIndex: number): number {
  return probabilities.reduce((sum, p, i) => sum + (p - (i === outcomeIndex ? 1 : 0)) ** 2, 0);
}

export function logLoss(probabilities: number[], outcomeIndex: number): number {
  return -Math.log(Math.max(EPS, probabilities[outcomeIndex]));
}
