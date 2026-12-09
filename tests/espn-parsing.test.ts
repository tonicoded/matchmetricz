import { describe, expect, it } from 'vitest';
import { moneylineToDecimal, removeMargin, scoreboardMonth } from '../lib/providers/espn';

describe('odds conversion', () => {
  it('converts American moneylines to decimal odds', () => {
    expect(moneylineToDecimal(-155)).toBeCloseTo(1 + 100 / 155, 9);
    expect(moneylineToDecimal(360)).toBeCloseTo(4.6, 9);
    expect(moneylineToDecimal(undefined)).toBeUndefined();
    expect(moneylineToDecimal(0)).toBeUndefined();
  });

  it('strips the bookmaker margin to probabilities that sum to one', () => {
    const stripped = removeMargin(1.65, 4.1, 4.5);
    expect(stripped).toBeDefined();
    const { home, draw, away } = stripped!.implied;
    expect(home + draw + away).toBeCloseTo(1, 9);
    expect(stripped!.overround).toBeGreaterThan(1);
    expect(home).toBeGreaterThan(away);
  });

  it('refuses to invent a market from incomplete prices', () => {
    expect(removeMargin(1.65, undefined, 4.5)).toBeUndefined();
    expect(removeMargin(undefined, undefined, undefined)).toBeUndefined();
  });
});

const online = process.env.OFFLINE !== '1';

describe.runIf(online)('ESPN month scoreboard', () => {
  it(
    'returns a month of fixtures in a single request',
    async () => {
      const now = new Date();
      const matches = await scoreboardMonth('premier-league', now.getUTCFullYear(), now.getUTCMonth());

      // A month payload carries `odds: [null]` for unpriced fixtures. Validating
      // the event array as a whole used to reject the entire response on that,
      // which emptied every fixture list in the app without erroring.
      expect(matches.length).toBeGreaterThan(0);

      for (const match of matches) {
        expect(match.id).toBeTruthy();
        expect(match.home.id).toBeTruthy();
        expect(match.away.id).toBeTruthy();
        expect(Number.isNaN(new Date(match.kickoff).getTime())).toBe(false);
        expect(['pre', 'live', 'post', 'postponed']).toContain(match.state);
      }
    },
    60_000,
  );
});
