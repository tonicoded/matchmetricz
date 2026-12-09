import { describe, expect, it } from 'vitest';
import { fitLeague, expectedGoals } from '../lib/model/dixon-coles';
import { buildElo, eloExpectation, ratingOf } from '../lib/model/elo';
import { formOf, headToHead, restDays, tableBefore, venueSplit } from '../lib/model/features';
import { blend } from '../lib/model/blend';
import type { HistoricalMatch } from '../lib/types';

/** A synthetic league where the truth is known: "strong" scores a lot and
 *  concedes little, "weak" does the opposite, and "mid" sits between them. */
function syntheticLeague(): HistoricalMatch[] {
  const teams = ['strong', 'mid', 'weak'];
  const goals: Record<string, { for: number; against: number }> = {
    strong: { for: 3, against: 0 },
    mid: { for: 1, against: 1 },
    weak: { for: 0, against: 3 },
  };
  const matches: HistoricalMatch[] = [];
  let day = 0;
  for (let round = 0; round < 20; round += 1) {
    for (const home of teams) {
      for (const away of teams) {
        if (home === away) continue;
        day += 2;
        matches.push({
          leagueId: 'eredivisie',
          date: new Date(Date.UTC(2024, 0, 1 + day)).toISOString(),
          homeTeam: home,
          awayTeam: away,
          homeGoals: Math.max(0, Math.round((goals[home].for + goals[away].against) / 2)),
          awayGoals: Math.max(0, Math.round((goals[away].for + goals[home].against) / 2)),
        });
      }
    }
  }
  return matches;
}

describe('Dixon-Coles fit', () => {
  const matches = syntheticLeague();
  const fit = fitLeague('eredivisie', matches, { asOf: new Date(Date.UTC(2026, 0, 1)) });

  it('recovers the ordering of attack and defence strength', () => {
    const strong = fit.teams.get('strong')!;
    const weak = fit.teams.get('weak')!;
    expect(strong.attack).toBeGreaterThan(weak.attack);
    // Lower defence value means fewer goals conceded.
    expect(strong.defence).toBeLessThan(weak.defence);
  });

  it('keeps the home advantage in a plausible range', () => {
    expect(fit.homeAdvantage).toBeGreaterThan(0.9);
    expect(fit.homeAdvantage).toBeLessThan(1.9);
  });

  it('expects more goals from the stronger side', () => {
    const lambdas = expectedGoals(fit, 'strong', 'weak');
    expect(lambdas.home).toBeGreaterThan(lambdas.away);
    expect(lambdas.known.home && lambdas.known.away).toBe(true);
  });

  it('treats an unseen club as exactly average rather than dropping it', () => {
    const lambdas = expectedGoals(fit, 'strong', 'never-played-here');
    expect(lambdas.known.away).toBe(false);
    expect(Number.isFinite(lambdas.away)).toBe(true);
    expect(lambdas.away).toBeGreaterThan(0);
  });

  it('produces a usable fit from an empty history instead of throwing', () => {
    const empty = fitLeague('eredivisie', []);
    expect(empty.matches).toBe(0);
    expect(Number.isFinite(empty.homeAdvantage)).toBe(true);
  });
});

describe('Elo', () => {
  const matches = syntheticLeague();

  it('rates the stronger side higher', () => {
    const table = buildElo(matches);
    expect(ratingOf(table, 'strong')).toBeGreaterThan(ratingOf(table, 'weak'));
  });

  it('gives the home side an edge at equal ratings', () => {
    expect(eloExpectation(1500, 1500, 65)).toBeGreaterThan(0.5);
    expect(eloExpectation(1500, 1500, 0)).toBeCloseTo(0.5, 9);
  });

  it('ignores matches at or after the cutoff', () => {
    const cutoff = new Date(matches[10].date);
    const table = buildElo(matches, {}, cutoff);
    const played = [...table.games.values()].reduce((a, b) => a + b, 0);
    expect(played).toBe(20); // 10 matches, two clubs each
  });
});

describe('features never read the future', () => {
  const matches = syntheticLeague();
  const cutoff = new Date(matches[30].date);

  it('form only counts matches before the cutoff', () => {
    const form = formOf(matches, 'strong', cutoff);
    expect(form.played).toBeGreaterThan(0);
    expect(form.played).toBeLessThanOrEqual(6);
  });

  it('head to head only counts meetings before the cutoff', () => {
    const h2h = headToHead(matches, 'strong', 'weak', cutoff);
    for (const meeting of h2h.meetings) {
      expect(new Date(meeting.date).getTime()).toBeLessThan(cutoff.getTime());
    }
  });

  it('the table before a date never includes later results', () => {
    const early = tableBefore(matches, new Date(matches[5].date));
    const late = tableBefore(matches, cutoff);
    const earlyPlayed = [...early.values()].reduce((a, r) => a + r.played, 0);
    const latePlayed = [...late.values()].reduce((a, r) => a + r.played, 0);
    expect(earlyPlayed).toBeLessThan(latePlayed);
  });

  it('rest days and venue splits are defined even with no prior match', () => {
    const start = new Date(Date.UTC(2023, 0, 1));
    expect(restDays(matches, 'strong', start)).toBeNull();
    expect(venueSplit(matches, 'strong', 'home', start).played).toBe(0);
  });
});

describe('blend', () => {
  const matches = syntheticLeague();
  const asOf = new Date(Date.UTC(2026, 0, 1));
  const fit = fitLeague('eredivisie', matches, { asOf });
  const elo = buildElo(matches);

  const build = (homeId: string, awayId: string, market?: Parameters<typeof blend>[0]['market']) =>
    blend({
      fit,
      elo,
      homeId,
      awayId,
      homeForm: formOf(matches, homeId, asOf),
      awayForm: formOf(matches, awayId, asOf),
      homeVenue: venueSplit(matches, homeId, 'home', asOf),
      awayVenue: venueSplit(matches, awayId, 'away', asOf),
      h2h: headToHead(matches, homeId, awayId, asOf),
      homeRest: restDays(matches, homeId, asOf),
      awayRest: restDays(matches, awayId, asOf),
      table: tableBefore(matches, asOf),
      market,
    });

  it('returns probabilities that sum to one', () => {
    const result = build('strong', 'weak');
    const { home, draw, away } = result.probabilities;
    expect(home + draw + away).toBeCloseTo(1, 9);
  });

  it('favours the stronger side', () => {
    const result = build('strong', 'weak');
    expect(result.probabilities.home).toBeGreaterThan(result.probabilities.away);
  });

  it('always explains itself, starting from the base model', () => {
    const result = build('strong', 'weak');
    expect(result.factors.length).toBeGreaterThan(1);
    expect(result.factors[0].key).toBe('base');
    for (const factor of result.factors) {
      expect(factor.detail.length).toBeGreaterThan(10);
      expect(Number.isFinite(factor.impact)).toBe(true);
    }
  });

  it('weights of the adjusting factors sum to one', () => {
    const total = build('strong', 'weak')
      .factors.slice(1)
      .reduce((sum, factor) => sum + factor.weight, 0);
    expect(total).toBeCloseTo(1, 2);
  });

  it('is pulled towards the market when a price is supplied', () => {
    const without = build('strong', 'weak');
    const withMarket = build('strong', 'weak', {
      source: 'test',
      home: 4,
      draw: 3.6,
      away: 1.8,
      implied: { home: 0.25, draw: 0.28, away: 0.47 },
      overround: 1.05,
      fetchedAt: asOf.toISOString(),
    });
    expect(withMarket.probabilities.home).toBeLessThan(without.probabilities.home);
    expect(withMarket.edge).toBeDefined();
    expect(withMarket.factors.some((f) => f.key === 'market')).toBe(true);
  });

  it('reports confidence between zero and one', () => {
    for (const pair of [['strong', 'weak'], ['mid', 'mid'], ['weak', 'strong']] as const) {
      const result = build(pair[0], pair[1]);
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
    }
  });

  it('keeps the scoreline list consistent with the probabilities', () => {
    const result = build('strong', 'weak');
    expect(result.topScorelines.length).toBe(5);
    const [first] = result.topScorelines;
    expect(result.predictedScore).toEqual({ home: first.home, away: first.away });
    for (let i = 1; i < result.topScorelines.length; i += 1) {
      expect(result.topScorelines[i - 1].probability).toBeGreaterThanOrEqual(
        result.topScorelines[i].probability,
      );
    }
  });
});
