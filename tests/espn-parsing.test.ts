import { describe, expect, it } from 'vitest';
import { matchSummary, moneylineToDecimal, oddsBoard, parseOdds, removeMargin, scoreboardMonth } from '../lib/providers/espn';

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

describe('bookmaker blocks', () => {
  it('reads an American book: moneylines, and a 2.5 totals line', () => {
    const price = parseOdds({
      provider: { name: 'DraftKings' },
      homeTeamOdds: { moneyLine: -120 },
      drawOdds: { moneyLine: 285 },
      awayTeamOdds: { moneyLine: 320 },
      overUnder: 2.5,
      overOdds: -140,
      underOdds: 110,
    });
    expect(price?.source).toBe('DraftKings');
    expect(price?.home).toBeCloseTo(1 + 100 / 120, 6);
    expect(price?.draw).toBeCloseTo(3.85, 6);
    expect(price?.over25).toBeCloseTo(1 + 100 / 140, 6);
    expect(price?.under25).toBeCloseTo(2.1, 6);
    expect(price?.display).toBeUndefined();
  });

  it('reads a British book: decimals, with the fraction kept beside them', () => {
    const price = parseOdds({
      provider: { name: 'Bet 365' },
      homeTeamOdds: { odds: { value: 1.8, summary: '4/5' } },
      drawOdds: { value: 3.75, summary: '11/4' },
      awayTeamOdds: { odds: { value: 4.333, summary: '10/3' } },
    });
    expect(price?.home).toBe(1.8);
    expect(price?.display).toEqual({ home: '4/5', draw: '11/4', away: '10/3' });
    const implied = price!.implied!;
    expect(implied.home + implied.draw + implied.away).toBeCloseTo(1, 9);
  });

  it('ignores a totals line that is not the one the model publishes', () => {
    const price = parseOdds({
      provider: { name: 'Bet 365' },
      homeTeamOdds: { odds: { value: 1.8 } },
      drawOdds: { value: 3.75 },
      awayTeamOdds: { odds: { value: 4.333 } },
      overUnder: 3.25,
      overOdds: -115,
      underOdds: -105,
    });
    expect(price?.over25).toBeUndefined();
    expect(price?.under25).toBeUndefined();
  });

  it('returns nothing when a leg of the three-way is missing', () => {
    expect(
      parseOdds({
        provider: { name: 'Bet 365' },
        homeTeamOdds: { odds: { value: 1.8 } },
        awayTeamOdds: { odds: { value: 4.333 } },
      }),
    ).toBeUndefined();
    expect(parseOdds(undefined)).toBeUndefined();
  });
});

describe('operator names stay inside the provider', () => {
  const online = process.env.OFFLINE !== '1';
  // Any firm the feed has been seen to name. The point of the test is that a
  // new one appearing in the feed cannot reach the page either, since what we
  // publish is a position, never a name.
  const BRANDS = /draftkings|bet ?365|caesars|espn bet|fanduel|betmgm|unibet|william hill|pinnacle|bwin/i;

  it.runIf(online)(
    'labels books by margin rank, and never by who is quoting',
    async () => {
      const now = new Date();
      const fixtures = await scoreboardMonth('premier-league', now.getUTCFullYear(), now.getUTCMonth());
      const withId = fixtures.find((m) => m.id);
      if (!withId) return;

      const board = await oddsBoard('premier-league', withId.id);
      for (const book of board.books) {
        expect(book.source).toMatch(/^Book \d+$/);
      }
      expect(JSON.stringify(board)).not.toMatch(BRANDS);
    },
    30_000,
  );

  it.runIf(online)('gives the single summary price a neutral label', async () => {
    const now = new Date();
      const fixtures = await scoreboardMonth('premier-league', now.getUTCFullYear(), now.getUTCMonth());
    const withId = fixtures.find((m) => m.id);
    if (!withId) return;

    const summary = await matchSummary('premier-league', withId.id);
    if (!summary.odds) return;
    expect(summary.odds.source).toBe('Market');
    expect(JSON.stringify(summary.odds)).not.toMatch(BRANDS);
  }, 30_000);
});
