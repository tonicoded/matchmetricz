import { describe, expect, it } from 'vitest';
import { brier, logLoss, logPool, normalize, poissonPmf, readMatrix, scoreMatrix, tau } from '../lib/model/poisson';

describe('poisson', () => {
  it('matches known pmf values', () => {
    expect(poissonPmf(0, 1)).toBeCloseTo(Math.exp(-1), 10);
    expect(poissonPmf(2, 1.5)).toBeCloseTo((1.5 ** 2 / 2) * Math.exp(-1.5), 10);
  });

  it('builds a matrix that sums to one', () => {
    const matrix = scoreMatrix(1.7, 1.1, 0.08);
    const total = matrix.grid.flat().reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1, 9);
  });

  it('keeps 1X2, over/under and BTTS consistent with the same matrix', () => {
    const read = readMatrix(scoreMatrix(1.6, 1.2, 0.05));
    expect(read.home + read.draw + read.away).toBeCloseTo(1, 9);
    expect(read.over25 + read.under25).toBeCloseTo(1, 9);
    expect(read.btts).toBeGreaterThan(0);
    expect(read.btts).toBeLessThan(1);
  });

  it('favours the side with more expected goals', () => {
    const read = readMatrix(scoreMatrix(2.4, 0.8, 0));
    expect(read.home).toBeGreaterThan(read.away);
    expect(read.mostLikely.home).toBeGreaterThanOrEqual(read.mostLikely.away);
  });

  it('applies the Dixon-Coles correction only to the four low scores', () => {
    expect(tau(0, 0, 1.4, 1.1, 0.1)).not.toBe(1);
    expect(tau(1, 1, 1.4, 1.1, 0.1)).not.toBe(1);
    expect(tau(2, 1, 1.4, 1.1, 0.1)).toBe(1);
    expect(tau(3, 2, 1.4, 1.1, 0.1)).toBe(1);
  });

  it('lifts the draw probability when rho is negative', () => {
    // Dixon & Coles (1997) sign convention: negative rho adds mass to 0-0 and
    // 1-1 and takes it from 1-0 and 0-1, which is what real football data
    // shows. Every league we fit lands on a negative rho.
    const without = readMatrix(scoreMatrix(1.3, 1.3, 0));
    const withRho = readMatrix(scoreMatrix(1.3, 1.3, -0.08));
    expect(withRho.draw).toBeGreaterThan(without.draw);
  });

  it('pools probabilities in log space without collapsing to the mean', () => {
    const pooled = logPool([[0.6, 0.25, 0.15], [0.4, 0.3, 0.3]], [0.5, 0.5]);
    expect(pooled.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(pooled[0]).toBeGreaterThan(0.45);
    expect(pooled[0]).toBeLessThan(0.55);
  });

  it('normalizes degenerate input instead of dividing by zero', () => {
    expect(normalize([0, 0, 0])).toEqual([1 / 3, 1 / 3, 1 / 3]);
  });

  it('scores a perfect and a wrong forecast as expected', () => {
    expect(brier([1, 0, 0], 0)).toBeCloseTo(0, 9);
    expect(brier([0, 0, 1], 0)).toBeCloseTo(2, 9);
    expect(logLoss([0.5, 0.25, 0.25], 0)).toBeCloseTo(Math.log(2), 9);
  });
});
