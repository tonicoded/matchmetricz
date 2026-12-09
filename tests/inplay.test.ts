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

import { withLiveState } from '../lib/model/engine';
import { elapsedMinutes } from '../lib/providers/espn';
import type { Match, Prediction } from '../lib/types';

/** A prediction whose blended probabilities deliberately disagree with what
 *  the two goal rates alone would give — that gap is the thing the anchor has
 *  to preserve. */
function fakePrediction(): Prediction {
  return {
    matchId: 'm1',
    leagueId: 'premier-league',
    generatedAt: new Date().toISOString(),
    frozen: true,
    probabilities: { home: 0.5, draw: 0.25, away: 0.25 },
    expectedGoals: { home: 1.5, draw: undefined as never, away: 1.2 } as never,
    predictedScore: { home: 1, away: 1 },
    topScorelines: [],
    over25: 0.5,
    btts: 0.5,
    confidence: 0.25,
    factors: [],
    modelVersion: 'test',
  } as Prediction;
}

function fakeMatch(patch: Partial<Match>): Match {
  return {
    id: 'm1',
    leagueId: 'premier-league',
    kickoff: new Date().toISOString(),
    state: 'live',
    home: { id: 'h', name: 'Home', shortName: 'Home' },
    away: { id: 'a', name: 'Away', shortName: 'Away' },
    score: { home: 0, away: 0 },
    ...patch,
  } as Match;
}

describe('live state keeps what the pre-match model knew', () => {
  it('returns the pre-match number exactly at kick-off', () => {
    const prediction = fakePrediction();
    const out = withLiveState(prediction, fakeMatch({ minute: 0 }));
    expect(out.live).toBeDefined();
    expect(out.live!.probabilities.home).toBeCloseTo(prediction.probabilities.home, 9);
    expect(out.live!.probabilities.draw).toBeCloseTo(prediction.probabilities.draw, 9);
    expect(out.live!.probabilities.away).toBeCloseTo(prediction.probabilities.away, 9);
    expect(out.live!.swing.home).toBeCloseTo(0, 9);
  });

  it('still carries the blend lean once the score moves', () => {
    const prediction = fakePrediction();
    const out = withLiveState(
      prediction,
      fakeMatch({ minute: 30, score: { home: 1, away: 0 } }),
    );
    // Pre-match had the hosts at 50% against a goal-rate model that said less,
    // so a goal up must leave them above what the rates alone would give.
    expect(out.live!.probabilities.home).toBeGreaterThan(0.6);
    expect(out.live!.swing.home).toBeGreaterThan(0);
    const total =
      out.live!.probabilities.home + out.live!.probabilities.draw + out.live!.probabilities.away;
    expect(total).toBeCloseTo(1, 9);
  });

  it('leaves a match that has not kicked off alone', () => {
    const prediction = fakePrediction();
    expect(withLiveState(prediction, fakeMatch({ state: 'pre' })).live).toBeUndefined();
    expect(withLiveState(prediction, fakeMatch({ state: 'post' })).live).toBeUndefined();
  });
});

describe('reading the clock', () => {
  it('prefers the numeric seconds the scoreboard gives', () => {
    expect(elapsedMinutes({ clock: 120, displayClock: "2'" })).toBe(2);
    expect(elapsedMinutes({ clock: 5400 })).toBe(90);
  });

  it('falls back to the text clock the summary header gives', () => {
    // This is the one that broke: the header carries no `clock` at all.
    expect(elapsedMinutes({ displayClock: "4'" })).toBe(4);
    expect(elapsedMinutes({ displayClock: "63'" })).toBe(63);
    expect(elapsedMinutes({ displayClock: "90'+3'" })).toBe(93);
    expect(elapsedMinutes({ displayClock: 'HT' })).toBe(45);
  });

  it('refuses nonsense rather than inventing a minute', () => {
    expect(elapsedMinutes(undefined)).toBeUndefined();
    expect(elapsedMinutes({})).toBeUndefined();
    expect(elapsedMinutes({ displayClock: '' })).toBeUndefined();
    expect(elapsedMinutes({ displayClock: '999' })).toBeUndefined();
  });
});
