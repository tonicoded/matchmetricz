import { describe, expect, it } from 'vitest';
import { callOf, goalBreakdown, oneIn, summarize, tierOf, verdictHeadline, waterfall } from '../lib/explain';
import { scoreMatrix } from '../lib/model/poisson';
import type { Prediction } from '../lib/types';

function prediction(overrides: Partial<Prediction> = {}): Prediction {
  return {
    matchId: '1',
    leagueId: 'bundesliga',
    generatedAt: '2026-12-11T00:00:00Z',
    frozen: false,
    probabilities: { home: 0.455, draw: 0.269, away: 0.276 },
    expectedGoals: { home: 1.6, away: 0.87 },
    predictedScore: { home: 1, away: 1 },
    topScorelines: [{ home: 1, away: 1, probability: 0.128 }],
    over25: 0.45,
    btts: 0.48,
    confidence: 0.18,
    factors: [
      { key: 'base', label: 'Attack & defence model', detail: '', impact: 0.163, weight: 1 },
      { key: 'market', label: 'Market price', detail: '', impact: -0.08, weight: 0.67 },
      { key: 'form', label: 'Recent form', detail: '', impact: 0.016, weight: 0.14 },
    ],
    modelVersion: 'test',
    ...overrides,
  };
}

describe('tiers and headlines', () => {
  it('labels a 46% lead a slight edge, not a lock', () => {
    expect(tierOf({ home: 0.46, draw: 0.27, away: 0.27 }).key).toBe('slight');
    expect(tierOf({ home: 0.38, draw: 0.31, away: 0.31 }).key).toBe('tossup');
    expect(tierOf({ home: 0.85, draw: 0.09, away: 0.06 }).key).toBe('heavy');
  });

  it('names the call', () => {
    expect(callOf({ home: 0.2, draw: 0.3, away: 0.5 })).toBe('away');
    expect(verdictHeadline({ home: 0.2, draw: 0.5, away: 0.3 }, { home: 'A', away: 'B' })).toBe('A draw');
    expect(verdictHeadline({ home: 0.6, draw: 0.2, away: 0.2 }, { home: 'A', away: 'B' })).toBe('A to win');
    expect(oneIn(0.128)).toBe('about 1 in 8');
  });
});

describe('waterfall', () => {
  it('starts at a third and lands exactly on the published number', () => {
    const steps = waterfall(prediction());
    expect(steps[0].to).toBeCloseTo(1 / 3);
    expect(steps.at(-1)!.to).toBe(0.455);
    // Every step starts where the previous one ended.
    for (let i = 1; i < steps.length - 1; i += 1) expect(steps[i].from).toBeCloseTo(steps[i - 1].to);
    // The ablation impacts here do not sum to the final figure, so the gap
    // is shown as its own step rather than hidden.
    expect(steps.some((s) => s.kind === 'remainder')).toBe(true);
  });
});

describe('summary', () => {
  it('quotes only figures that are on the prediction', () => {
    const lines = summarize(prediction(), { home: 'Hamburg', away: 'Schalke' });
    expect(lines[0]).toContain('46%');
    expect(lines[0]).toContain('slight edge');
    expect(lines.join(' ')).toContain('1–1');
    expect(lines.at(-1)).toContain('No bookmaker price');
  });
});

describe('goal breakdown', () => {
  it('reads totals and regions off the same grid as the prediction', () => {
    const { grid } = scoreMatrix(1.6, 0.87, -0.05);
    const b = goalBreakdown(grid);
    const total = b.totals.reduce((s, t) => s + t.probability, 0);
    expect(total).toBeCloseTo(1, 6);
    expect(b.regions.home + b.regions.draw + b.regions.away).toBeCloseTo(1, 6);
    const over = b.totals.filter((t) => t.goals >= 3).reduce((s, t) => s + t.probability, 0);
    expect(over).toBeGreaterThan(0.3);
    expect(b.grid).toHaveLength(6);
  });
});
