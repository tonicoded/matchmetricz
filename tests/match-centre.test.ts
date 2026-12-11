import { describe, expect, it } from 'vitest';
import { geometry, shotXg, XG_MODEL } from '../lib/model/shotxg';
import { goalsDistribution, resultFromChances } from '../lib/model/matchflow';
import { bodyOf, parseCentre, situationOf } from '../lib/providers/espn-centre';
import { teamPath, teamSlug } from '../lib/teams';

describe('shot xG model', () => {
  it('rates a close central shot far above a long-range one', () => {
    const close = shotXg({ x: 94, y: 50, body: 'foot', situation: 'open' });
    const far = shotXg({ x: 70, y: 50, body: 'foot', situation: 'open' });
    expect(close).toBeGreaterThan(0.25);
    expect(far).toBeLessThan(0.06);
  });

  it('rates a header below the same shot with the foot, and a penalty at the fixed rate', () => {
    const foot = shotXg({ x: 92, y: 50, body: 'foot', situation: 'open' });
    const head = shotXg({ x: 92, y: 50, body: 'head', situation: 'open' });
    expect(head).toBeLessThan(foot);
    expect(shotXg({ x: 89, y: 50, body: 'foot', situation: 'penalty' })).toBe(XG_MODEL.penalty);
  });

  it('measures distance on a real pitch, from the goal centre', () => {
    const g = geometry(100, 50);
    expect(g.distance).toBeLessThan(0.5);
    expect(geometry(50, 50).distance).toBeCloseTo(52.5, 1);
  });
});

describe('match flow', () => {
  it('turns shot chances into a goal distribution that sums to one', () => {
    const dist = goalsDistribution([0.5, 0.5]);
    expect(dist[0]).toBeCloseTo(0.25, 10);
    expect(dist[1]).toBeCloseTo(0.5, 10);
    expect(dist[2]).toBeCloseTo(0.25, 10);
  });

  it('gives the side with the better chances the better deserved result', () => {
    const r = resultFromChances([0.6, 0.4, 0.3, 0.2], [0.05, 0.05]);
    expect(r.home + r.draw + r.away).toBeCloseTo(1, 8);
    expect(r.home).toBeGreaterThan(0.7);
    expect(r.away).toBeLessThan(0.05);
  });
});

describe('ESPN match centre parsing', () => {
  it('reads body part and situation from the commentary text', () => {
    expect(bodyOf('Attempt saved. X (A) header from the centre of the box')).toBe('head');
    expect(bodyOf('Attempt missed. X (A) right footed shot from outside the box')).toBe('foot');
    expect(situationOf('Goal! ... following a corner.', 'Goal - Header')).toBe('corner');
    expect(situationOf('Attempt saved. X (A) right footed shot from the centre of the box. Assisted by Y with a cross following a fast break.', 'Shot On Target')).toBe('fast-break');
    expect(situationOf('Goal! X (A) converts the penalty', 'Penalty - Scored')).toBe('penalty');
    expect(situationOf('shot from very close range inside the penalty area', 'Shot On Target')).toBe('open');
  });

  it('turns commentary plays into shots and corners for the right side', () => {
    const centre = parseCentre(
      {
        commentary: [
          {
            text: 'Attempt saved. Cole Palmer (Chelsea) left footed shot from the centre of the box.',
            play: { type: { text: 'Shot On Target' }, team: { displayName: 'Chelsea' }, clock: { value: 600, displayValue: "10'" }, fieldPositionX: 88, fieldPositionY: 48 },
          },
          {
            text: 'Corner, Liverpool. Conceded by Levi Colwill.',
            play: { type: { text: 'Corner Awarded' }, team: { displayName: 'Liverpool' }, clock: { value: 900, displayValue: "15'" } },
          },
        ],
      },
      'Chelsea',
      'Liverpool',
    );
    expect(centre?.shots).toHaveLength(1);
    expect(centre?.shots[0]).toMatchObject({ side: 'home', outcome: 'saved', body: 'foot', player: 'Cole Palmer' });
    expect(centre?.corners).toEqual([{ minute: 15, side: 'away' }]);
  });
});

describe('team pages', () => {
  it('builds a readable path from the club name', () => {
    expect(teamSlug({ name: 'Manchester City' })).toBe('manchester-city');
    expect(teamPath({ name: 'Bayern München' })).toBe('/team/bayern-munchen');
  });
});

import { europeanLeagueFit, fitEurope } from '../lib/model/europe';
import type { LeagueFit } from '../lib/model/dixon-coles';

describe('European scale', () => {
  // Two leagues whose clubs look identical at home; abroad, league A wins.
  const team = (id: string) => [id, { teamId: id, attack: 1.2, defence: 0.9, matches: 30, weight: 30 }] as const;
  const domestic = {
    leagueId: 'pooled',
    teams: new Map([team('a1'), team('a2'), team('b1'), team('b2')]),
    homeAdvantage: 1.25,
    rho: -0.05,
    baseline: 1.35,
    matches: 100,
    fittedAt: '',
    logLikelihood: 0,
  } as LeagueFit;
  const leagueOf = new Map([['a1', 'premier-league'], ['a2', 'premier-league'], ['b1', 'eredivisie'], ['b2', 'eredivisie']]);
  const games = Array.from({ length: 80 }, (_, i) => {
    const aHome = i % 2 === 0;
    const a = i % 4 < 2 ? 'a1' : 'a2';
    const b = i % 3 === 0 ? 'b1' : 'b2';
    return {
      id: String(i),
      date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
      homeTeam: aHome ? a : b,
      awayTeam: aHome ? b : a,
      homeGoals: aHome ? 3 : 0,
      awayGoals: aHome ? 0 : 2,
      competition: 'test',
    };
  });
  // A club from outside the modelled leagues that loses heavily to both.
  const minnow = Array.from({ length: 10 }, (_, i) => ({
    id: `m${i}`,
    date: new Date(Date.UTC(2026, 3, 1 + i)).toISOString(),
    homeTeam: i % 2 ? 'minnow' : 'b1',
    awayTeam: i % 2 ? 'b1' : 'minnow',
    homeGoals: i % 2 ? 0 : 4,
    awayGoals: i % 2 ? 3 : 0,
    competition: 'test',
  }));
  const fit = fitEurope(domestic, leagueOf, [...games, ...minnow], { asOf: new Date('2026-06-01') });

  it('rates the league that wins abroad above the one that loses', () => {
    expect(fit.offsets.get('premier-league')).toBe(0);
    expect(fit.offsets.get('eredivisie')!).toBeLessThan(-0.2);
  });

  it('rates an outside club from its European games and keeps unseen clubs on the scale', () => {
    const scaled = europeanLeagueFit(domestic, fit, leagueOf);
    const b1 = scaled.teams.get('b1')!;
    const minnowStrength = scaled.teams.get('minnow')!;
    expect(minnowStrength.attack).toBeLessThan(b1.attack);
    expect(scaled.fallback).toBeDefined();
  });
});
