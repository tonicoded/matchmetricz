import { describe, expect, it } from 'vitest';
import { displayName, sameTeam, teamKey } from '../lib/providers/names';

describe('team name normalisation', () => {
  it('joins the spellings our sources actually use', () => {
    // ESPN / football-data.co.uk / ClubElo disagree on all of these.
    expect(sameTeam('PSV Eindhoven', 'PSV')).toBe(true);
    expect(sameTeam('Manchester City', 'Man City')).toBe(true);
    expect(sameTeam('Manchester United', 'Man Utd')).toBe(true);
    expect(sameTeam('Tottenham Hotspur', 'Spurs')).toBe(true);
    expect(sameTeam('Bayern Munich', 'Bayern München')).toBe(true);
    expect(sameTeam('Borussia Mönchengladbach', 'MGladbach')).toBe(true);
    expect(sameTeam('Paris Saint-Germain', 'Paris SG')).toBe(true);
    expect(sameTeam('Internazionale', 'Inter Milan')).toBe(true);
    expect(sameTeam('Atlético Madrid', 'Ath Madrid')).toBe(true);
    expect(sameTeam('Athletic Club', 'Ath Bilbao')).toBe(true);
    expect(sameTeam('Wolverhampton Wanderers', 'Wolves')).toBe(true);
    expect(sameTeam('1. FC Köln', 'FC Koln')).toBe(true);
  });

  it('keeps genuinely different clubs apart', () => {
    expect(sameTeam('Manchester City', 'Manchester United')).toBe(false);
    expect(sameTeam('AC Milan', 'Inter Milan')).toBe(false);
    expect(sameTeam('Real Madrid', 'Real Sociedad')).toBe(false);
    expect(sameTeam('Sparta Rotterdam', 'Feyenoord')).toBe(false);
    // Two Madrid clubs that both strip down to short tokens.
    expect(sameTeam('Atlético Madrid', 'Real Madrid')).toBe(false);
  });

  it('strips accents, punctuation and club-type suffixes', () => {
    expect(teamKey('  FC   Utrecht ')).toBe(teamKey('Utrecht'));
    expect(teamKey('Brighton & Hove Albion')).toBe(teamKey('Brighton'));
  });

  it('never returns an empty key for a real name', () => {
    for (const name of ['Ajax', 'AZ', 'FC Porto', 'SC Freiburg']) {
      expect(teamKey(name).length).toBeGreaterThan(0);
    }
  });

  it('renders a readable label for a canonical key', () => {
    expect(displayName('psv')).toBe('PSV');
    expect(displayName('man city')).toBe('Manchester City');
    expect(displayName('unknown club')).toBe('Unknown Club');
  });
});
