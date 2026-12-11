import { describe, expect, it } from 'vitest';
import { alignGrid, comboProbability, naiveProbability, satisfies } from '../lib/model/builder';
import { scoreMatrix, readMatrix } from '../lib/model/poisson';
import { simulateSeason, seasonState } from '../lib/model/simulate';
import { fitLeague } from '../lib/model/dixon-coles';
import { buildElo } from '../lib/model/elo';
import { expectedPoints, xgTable } from '../lib/model/xg';
import { valueReadings } from '../lib/value';
import type { HistoricalMatch, Match, Prediction } from '../lib/types';

const grid = scoreMatrix(1.6, 1.1, -0.05).grid;

describe('bet builder', () => {
  it('reads single outcomes exactly as the score table does', () => {
    const read = readMatrix({ grid, lambdaHome: 1.6, lambdaAway: 1.1 });
    expect(comboProbability(grid, [{ kind: 'result', pick: 'home' }])).toBeCloseTo(read.home, 10);
    expect(comboProbability(grid, [{ kind: 'total', line: 2.5, side: 'over' }])).toBeCloseTo(read.over25, 10);
    expect(comboProbability(grid, [{ kind: 'btts', yes: true }])).toBeCloseTo(read.btts, 10);
  });

  it('knows correlated parts are not independent', () => {
    const picks = [
      { kind: 'btts', yes: true },
      { kind: 'total', line: 2.5, side: 'over' },
    ] as const;
    // Both scoring makes three goals likelier, so the joint beats the product.
    expect(comboProbability(grid, [...picks])).toBeGreaterThan(naiveProbability(grid, [...picks]));
  });

  it('returns zero for outcomes that cannot happen together', () => {
    expect(comboProbability(grid, [{ kind: 'result', pick: 'draw' }, { kind: 'margin', team: 'home', atLeast: 2 }])).toBe(0);
    expect(satisfies({ kind: 'cleanSheet', team: 'away' }, 0, 0)).toBe(true);
  });

  it('scales the grid to the published 1X2 and keeps it a distribution', () => {
    const target = { home: 0.5, draw: 0.3, away: 0.2 };
    const aligned = alignGrid(grid, target);
    expect(comboProbability(aligned, [{ kind: 'result', pick: 'home' }])).toBeCloseTo(0.5, 6);
    expect(comboProbability(aligned, [{ kind: 'result', pick: 'draw' }])).toBeCloseTo(0.3, 6);
    expect(aligned.flat().reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
  });
});

/** Four clubs, half a season played: A strong, D weak. */
function halfSeason(): HistoricalMatch[] {
  const strength: Record<string, number> = { a: 2.4, b: 1.4, c: 1.1, d: 0.5 };
  const out: HistoricalMatch[] = [];
  let day = 0;
  // Two earlier seasons so the fit has history, then this season's first leg.
  for (const year of [2024, 2025]) {
    for (const home of Object.keys(strength)) {
      for (const away of Object.keys(strength)) {
        if (home === away) continue;
        day += 3;
        out.push({
          leagueId: 'eredivisie',
          date: new Date(Date.UTC(year, 8, 1 + (day % 200))).toISOString(),
          homeTeam: home,
          awayTeam: away,
          homeGoals: Math.round(strength[home]),
          awayGoals: Math.round(strength[away] * 0.8),
          homeXg: strength[home],
          awayXg: strength[away] * 0.8,
        });
      }
    }
  }
  const legs = [
    ['a', 'b'], ['c', 'd'], ['a', 'c'], ['b', 'd'], ['a', 'd'], ['b', 'c'],
  ];
  legs.forEach(([home, away], i) => {
    out.push({
      leagueId: 'eredivisie',
      date: new Date(Date.UTC(2026, 7, 10 + i * 7)).toISOString(),
      homeTeam: home,
      awayTeam: away,
      homeGoals: Math.round(strength[home]),
      awayGoals: Math.round(strength[away] * 0.8),
      homeXg: strength[home],
      awayXg: strength[away] * 0.8,
    });
  });
  return out.sort((x, y) => x.date.localeCompare(y.date));
}

describe('season simulator', () => {
  const asOf = new Date(Date.UTC(2026, 10, 1));
  const matches = halfSeason();

  it('treats every unplayed home-and-away pairing as still to come', () => {
    const state = seasonState(matches, asOf);
    expect(state.played).toBe(6);
    expect(state.remaining).toHaveLength(6);
    expect(state.remaining.some((f) => f.home === 'a' && f.away === 'b')).toBe(false);
    expect(state.remaining.some((f) => f.home === 'b' && f.away === 'a')).toBe(true);
  });

  it('produces position distributions that sum to one per club and per place', () => {
    const fit = fitLeague('eredivisie', matches, { asOf });
    const elo = buildElo(matches, {}, asOf);
    const sim = simulateSeason({ fit, elo, matches }, { leagueId: 'eredivisie', asOf, runs: 2000, zones: { top: 1, relegation: 1 } });
    expect(sim).not.toBeNull();
    for (const team of sim!.teams) {
      expect(team.positions.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    }
    for (let pos = 0; pos < 4; pos += 1) {
      expect(sim!.teams.reduce((s, t) => s + t.positions[pos], 0)).toBeCloseTo(1, 9);
    }
    const title = sim!.teams.reduce((s, t) => s + t.title, 0);
    expect(title).toBeCloseTo(1, 9);
    // The strongest side leads and the weakest is likeliest to finish last.
    expect(sim!.teams[0].teamId).toBe('a');
    expect([...sim!.teams].sort((x, y) => y.relegation - x.relegation)[0].teamId).toBe('d');
  });

  it('is deterministic for the same inputs', () => {
    const fit = fitLeague('eredivisie', matches, { asOf });
    const elo = buildElo(matches, {}, asOf);
    const run = () => simulateSeason({ fit, elo, matches }, { leagueId: 'eredivisie', asOf, runs: 500, zones: { top: 1, relegation: 1 } });
    expect(run()!.teams.map((t) => t.title)).toEqual(run()!.teams.map((t) => t.title));
  });
});

describe('expected goals', () => {
  it('gives the side with more xG more expected points, summing to 2-3 per match', () => {
    const xp = expectedPoints(2.0, 0.6);
    expect(xp.home).toBeGreaterThan(xp.away);
    expect(xp.home + xp.away).toBeGreaterThan(2);
    expect(xp.home + xp.away).toBeLessThan(3);
    const even = expectedPoints(1.2, 1.2);
    expect(even.home).toBeCloseTo(even.away, 9);
  });

  it('only counts this season', () => {
    const rows = xgTable(halfSeason(), new Date(Date.UTC(2026, 10, 1)));
    expect(rows.reduce((s, r) => s + r.played, 0)).toBe(12);
  });
});

describe('value readings', () => {
  const match = {
    id: '1',
    leagueId: 'premier-league',
    kickoff: '2026-12-20T15:00:00Z',
    state: 'pre',
    home: { id: 'h', name: 'Home', shortName: 'Home' },
    away: { id: 'a', name: 'Away', shortName: 'Away' },
  } as Match;
  const prediction = {
    probabilities: { home: 0.5, draw: 0.27, away: 0.23 },
    over25: 0.55,
    market: {
      source: 'Market',
      home: 2.0,
      draw: 3.4,
      away: 4.0,
      over25: 1.9,
      under25: 1.9,
      implied: { home: 0.48, draw: 0.28, away: 0.24 },
      fetchedAt: '2026-12-19T00:00:00Z',
    },
    edge: { home: 0.06, draw: -0.03, away: -0.03 },
  } as unknown as Prediction;

  it('reconstructs the model-only chance and prices it', () => {
    const readings = valueReadings(match, prediction);
    const home = readings.find((r) => r.market === 'home')!;
    expect(home.model).toBeCloseTo(0.54, 9);
    expect(home.value).toBeCloseTo(0.54 * 2.0 - 1, 9);
    expect(home.fair).toBeCloseTo(1 / 0.54, 9);
    const over = readings.find((r) => r.market === 'over25')!;
    expect(over.implied).toBeCloseTo(0.5, 9);
    expect(over.value).toBeCloseTo(0.55 * 1.9 - 1, 9);
  });

  it('says nothing about in-play prices', () => {
    const live = { ...prediction, market: { ...prediction.market!, inPlay: true } } as Prediction;
    expect(valueReadings(match, live)).toHaveLength(0);
  });
});
