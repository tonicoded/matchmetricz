import { describe, expect, it } from 'vitest';
import { inPlay, remainingFraction, RED_CARD } from '../lib/model/inplay';

const LH = 1.5;
const LA = 1.2;

describe('in-play conditioning', () => {
  it('reproduces the pre-match picture at kick-off', () => {
    const out = inPlay(LH, LA, { minute: 0, score: { home: 0, away: 0 } });
    // Independent Poisson at these rates: home is the favourite, draw ~25%.
    expect(out.probabilities.home).toBeGreaterThan(out.probabilities.away);
    expect(out.probabilities.draw).toBeGreaterThan(0.2);
    expect(out.probabilities.draw).toBeLessThan(0.3);
    expect(out.expectedFinal.home).toBeCloseTo(LH, 5);
    expect(out.minutesLeft).toBe(90);
  });

  it('sums to one', () => {
    for (const minute of [0, 15, 45, 70, 89, 95]) {
      const out = inPlay(LH, LA, { minute, score: { home: 1, away: 1 } });
      const total = out.probabilities.home + out.probabilities.draw + out.probabilities.away;
      expect(total).toBeCloseTo(1, 10);
    }
  });

  it('converges on the current result as the clock runs out', () => {
    const late = inPlay(LH, LA, { minute: 94, score: { home: 2, away: 0 } });
    expect(late.probabilities.home).toBeGreaterThan(0.99);
    expect(late.minutesLeft).toBe(0);
  });

  it('a goal behind late is worth less than a goal behind early', () => {
    const early = inPlay(LH, LA, { minute: 10, score: { home: 0, away: 1 } });
    const late = inPlay(LH, LA, { minute: 80, score: { home: 0, away: 1 } });
    expect(early.probabilities.home).toBeGreaterThan(late.probabilities.home);
    expect(late.probabilities.away).toBeGreaterThan(early.probabilities.away);
  });

  it('being a goal up beats the pre-match price', () => {
    const before = inPlay(LH, LA, { minute: 0, score: { home: 0, away: 0 } });
    const ahead = inPlay(LH, LA, { minute: 30, score: { home: 1, away: 0 } });
    expect(ahead.probabilities.home).toBeGreaterThan(before.probabilities.home);
  });

  it('a dismissal moves the match against the ten men', () => {
    const level = inPlay(LH, LA, { minute: 30, score: { home: 0, away: 0 } });
    const homeDown = inPlay(LH, LA, {
      minute: 30,
      score: { home: 0, away: 0 },
      redCards: { home: 1, away: 0 },
    });
    expect(homeDown.probabilities.home).toBeLessThan(level.probabilities.home);
    expect(homeDown.probabilities.away).toBeGreaterThan(level.probabilities.away);
    // And it works through the measured multipliers, not a guess.
    expect(homeDown.remainingGoals.home / level.remainingGoals.home).toBeCloseTo(
      RED_CARD.scoring,
      6,
    );
    expect(homeDown.remainingGoals.away / level.remainingGoals.away).toBeCloseTo(
      RED_CARD.conceding,
      6,
    );
  });

  it('counts stoppage time as still playable', () => {
    expect(remainingFraction(90)).toBeGreaterThan(0);
    expect(remainingFraction(94)).toBe(0);
    expect(remainingFraction(45)).toBeCloseTo(49 / 90, 6);
    expect(remainingFraction(0)).toBe(1);
  });

  it('never returns a negative or absurd remainder', () => {
    expect(remainingFraction(-5)).toBe(1);
    expect(remainingFraction(400)).toBe(0);
    expect(remainingFraction(100, 3)).toBeGreaterThan(0); // extra time
  });
});
