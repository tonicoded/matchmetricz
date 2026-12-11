/** Where the model and the market disagree, priced.
 *
 *  For each outcome of a priced fixture: the goals model's own chance (before
 *  the market is pooled in), the market's margin-free chance, the price on
 *  offer, and the model's fair price. "Value" is what the model alone would
 *  expect a unit stake at that price to return. It is a reading of a
 *  disagreement, not a tip: over finished seasons the market's own numbers
 *  have been slightly sharper than the model's, which is why the published
 *  prediction leans three quarters towards the market. */

import type { Match, Prediction } from './types';

export type ValueMarket = 'home' | 'draw' | 'away' | 'over25' | 'under25';

export interface ValueReading {
  match: Match;
  prediction: Prediction;
  market: ValueMarket;
  /** The goals model on its own. */
  model: number;
  /** The market, margin removed. */
  implied: number;
  /** What the page publishes: model and market pooled. */
  published: number;
  /** Decimal price as quoted, margin included. */
  price: number;
  /** 1 / model. */
  fair: number;
  /** model - implied, in probability points. */
  gap: number;
  /** model * price - 1. */
  value: number;
}

export function valueLabel(market: ValueMarket, match: Pick<Match, 'home' | 'away'>): string {
  switch (market) {
    case 'home':
      return `${match.home.shortName || match.home.name} win`;
    case 'away':
      return `${match.away.shortName || match.away.name} win`;
    case 'draw':
      return 'Draw';
    case 'over25':
      return 'Over 2.5 goals';
    case 'under25':
      return 'Under 2.5 goals';
  }
}

export function valueReadings(match: Match, prediction: Prediction): ValueReading[] {
  const market = prediction.market;
  const implied = market?.implied;
  const edge = prediction.edge;
  if (!market || !implied || !edge || market.inPlay) return [];
  const out: ValueReading[] = [];

  for (const key of ['home', 'draw', 'away'] as const) {
    const price = market[key];
    if (!price || price <= 1) continue;
    const model = clamp(implied[key] + edge[key]);
    out.push(reading(match, prediction, key, model, implied[key], prediction.probabilities[key], price));
  }

  // Totals: the model's own over/under 2.5 against the book's, margin removed
  // the same proportional way.
  const over = market.over25;
  const under = market.under25;
  if (over && under && over > 1 && under > 1) {
    const total = 1 / over + 1 / under;
    const impliedOver = 1 / over / total;
    out.push(reading(match, prediction, 'over25', prediction.over25, impliedOver, prediction.over25, over));
    out.push(
      reading(match, prediction, 'under25', 1 - prediction.over25, 1 - impliedOver, 1 - prediction.over25, under),
    );
  }
  return out;
}

function reading(
  match: Match,
  prediction: Prediction,
  market: ValueMarket,
  model: number,
  implied: number,
  published: number,
  price: number,
): ValueReading {
  return {
    match,
    prediction,
    market,
    model,
    implied,
    published,
    price,
    fair: model > 0 ? 1 / model : Infinity,
    gap: model - implied,
    value: model * price - 1,
  };
}

function clamp(p: number) {
  return Math.max(0.001, Math.min(0.999, p));
}
