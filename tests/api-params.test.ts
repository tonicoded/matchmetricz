import { describe, expect, it } from 'vitest';
import { dateParam, intParam, leaguesFrom } from '../lib/api';
import { LEAGUE_IDS } from '../lib/config/leagues';

describe('query parameters', () => {
  it('uses the default when a number is absent or blank', () => {
    // Number(null) and Number('') are both 0, which would otherwise clamp to
    // the minimum and quietly shrink every default window.
    expect(intParam(new URLSearchParams(''), 'window', 180, 30, 540)).toBe(180);
    expect(intParam(new URLSearchParams('window='), 'window', 180, 30, 540)).toBe(180);
    expect(intParam(new URLSearchParams('window=  '), 'window', 180, 30, 540)).toBe(180);
  });

  it('uses the default when a number cannot be parsed', () => {
    expect(intParam(new URLSearchParams('window=soon'), 'window', 7, 1, 21)).toBe(7);
  });

  it('reads and clamps a supplied number', () => {
    expect(intParam(new URLSearchParams('window=14'), 'window', 7, 1, 21)).toBe(14);
    expect(intParam(new URLSearchParams('window=900'), 'window', 7, 1, 21)).toBe(21);
    expect(intParam(new URLSearchParams('window=0'), 'window', 7, 1, 21)).toBe(1);
    expect(intParam(new URLSearchParams('window=-5'), 'window', 7, 1, 21)).toBe(1);
  });

  it('falls back to every league for a missing or unknown league', () => {
    expect(leaguesFrom(new URLSearchParams(''))).toEqual(LEAGUE_IDS);
    expect(leaguesFrom(new URLSearchParams('league=all'))).toEqual(LEAGUE_IDS);
    expect(leaguesFrom(new URLSearchParams('league=not-a-league'))).toEqual(LEAGUE_IDS);
  });

  it('accepts one league or a list', () => {
    expect(leaguesFrom(new URLSearchParams('league=serie-a'))).toEqual(['serie-a']);
    expect(leaguesFrom(new URLSearchParams('league=serie-a,ligue-1'))).toEqual(['serie-a', 'ligue-1']);
    // Unknown entries are dropped, known ones kept.
    expect(leaguesFrom(new URLSearchParams('league=serie-a,nope'))).toEqual(['serie-a']);
  });

  it('parses only a full ISO date', () => {
    expect(dateParam(new URLSearchParams('date=2026-12-13'), 'date')?.toISOString()).toBe(
      '2026-12-13T00:00:00.000Z',
    );
    expect(dateParam(new URLSearchParams('date=13-12-2026'), 'date')).toBeNull();
    expect(dateParam(new URLSearchParams(''), 'date')).toBeNull();
  });
});
