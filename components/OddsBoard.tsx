/** What the market is charging, beside what the model thinks.
 *
 *  Prices as published, the margin each book is taking, and the price our own
 *  probability implies. Two things the feed offers and this panel does not
 *  pass on: the name of the firm behind each price, and the bet-slip link
 *  attached to it. Both would turn a model readout into a shop window, and
 *  this is a statistics site. A book is identified by its position — Book 1
 *  is whichever is taking the smallest margin.
 */

import type { MarketOdds, Match, OddsBoard, Prediction } from '@/lib/types';
import { Crest, Empty, pct } from './ui';

/** Decimal odds that would make a probability a break-even bet. */
function fairPrice(probability: number): string {
  if (!(probability > 0.0005)) return '—';
  return (1 / probability).toFixed(2);
}

function decimal(value: number | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(2) : '—';
}

type Outcome = 'home' | 'draw' | 'away';
const OUTCOMES: Outcome[] = ['home', 'draw', 'away'];

/** The best number on offer for each outcome, so the highlight marks the row
 *  a reader would actually have taken. */
function bestPrices(books: MarketOdds[]): Record<Outcome, number | undefined> {
  const best = { home: undefined, draw: undefined, away: undefined } as Record<
    Outcome,
    number | undefined
  >;
  for (const book of books) {
    for (const key of OUTCOMES) {
      const price = book[key];
      if (typeof price === 'number' && (best[key] === undefined || price > best[key]!)) {
        best[key] = price;
      }
    }
  }
  return best;
}

function PriceCell({
  price,
  display,
  best,
}: {
  price?: number;
  display?: string;
  best: boolean;
}) {
  return (
    <td className="px-1.5 py-2 text-center sm:px-2.5">
      <span
        className={`inline-flex min-w-[52px] flex-col items-center rounded-[8px] px-2 py-1 leading-none ${
          best ? 'bg-neon/[0.11] ring-1 ring-inset ring-neon/35' : 'bg-white/[0.03]'
        }`}
      >
        <span className={`text-[13px] font-semibold tabular ${best ? 'text-neon' : 'text-chalk'}`}>
          {decimal(price)}
        </span>
        {display && <span className="mt-[3px] text-[9.5px] tabular text-faint">{display}</span>}
      </span>
    </td>
  );
}

function Header({ match }: { match: Match }) {
  return (
    <thead>
      <tr className="text-[10.5px] uppercase tracking-wide text-faint">
        <th className="px-3 py-2 text-left font-medium sm:px-4">Book</th>
        {(
          [
            { key: 'home', team: match.home },
            { key: 'draw', team: null },
            { key: 'away', team: match.away },
          ] as const
        ).map(({ key, team }) => (
          <th key={key} className="px-1.5 py-2 font-medium sm:px-2.5">
            <span className="flex flex-col items-center gap-1">
              {team ? (
                <>
                  <Crest src={team.crest} alt={team.shortName} size={18} />
                  <span className="max-w-[72px] truncate normal-case tracking-normal text-[10.5px] text-muted">
                    {team.shortName}
                  </span>
                </>
              ) : (
                <>
                  <span className="flex h-[18px] items-center text-[13px] text-faint">×</span>
                  <span className="normal-case tracking-normal text-[10.5px] text-muted">Draw</span>
                </>
              )}
            </span>
          </th>
        ))}
        <th className="px-3 py-2 text-right font-medium sm:px-4">Margin</th>
      </tr>
    </thead>
  );
}

/** Model probability against the sharpest book on the board, outcome by
 *  outcome. The sharpest book is the one taking the smallest margin, which is
 *  the closest thing on a free feed to a fair price. */
function EdgeStrip({ prediction, sharpest }: { prediction: Prediction; sharpest: MarketOdds }) {
  const implied = sharpest.implied;
  if (!implied) return null;

  const rows = OUTCOMES.map((key) => ({
    key,
    model: prediction.probabilities[key],
    market: implied[key],
    diff: prediction.probabilities[key] - implied[key],
  }));

  return (
    <div className="grid grid-cols-3 gap-2 px-3 pb-3 pt-3 sm:px-4">
      {rows.map((row) => (
        <div key={row.key} className="rounded-[11px] border border-line bg-white/[0.018] px-2.5 py-2.5">
          <p className="eyebrow !text-[9.5px]">
            {row.key === 'home' ? 'Home' : row.key === 'draw' ? 'Draw' : 'Away'}
          </p>
          <p className="mt-1.5 text-[17px] font-semibold tabular leading-none text-chalk">
            {pct(row.model, 1)}
          </p>
          <p className="mt-1.5 text-[10.5px] tabular text-faint">market {pct(row.market, 1)}</p>
          <p
            className={`mt-0.5 text-[10.5px] font-semibold tabular ${
              row.diff > 0.02 ? 'text-neon' : row.diff < -0.02 ? 'text-loss' : 'text-muted'
            }`}
          >
            {row.diff > 0 ? '+' : ''}
            {(row.diff * 100).toFixed(1)} pts
          </p>
        </div>
      ))}
    </div>
  );
}

function Totals({ books, prediction }: { books: MarketOdds[]; prediction: Prediction }) {
  const book = books.find((b) => b.over25 && b.under25);
  if (!book?.over25 || !book.under25) return null;

  const raw = 1 / book.over25 + 1 / book.under25;
  const impliedOver = 1 / book.over25 / raw;

  return (
    <div className="border-t border-line px-3 py-3 sm:px-4">
      <p className="eyebrow !text-[9.5px]">Over / under 2.5 goals · {book.source}</p>
      <div className="mt-2 flex items-center gap-2 text-[12px]">
        <span className="rounded-[8px] bg-white/[0.03] px-2.5 py-1.5 tabular text-chalk">
          Over {book.over25.toFixed(2)}
        </span>
        <span className="rounded-[8px] bg-white/[0.03] px-2.5 py-1.5 tabular text-chalk">
          Under {book.under25.toFixed(2)}
        </span>
        <span className="ml-auto text-right text-[11px] leading-tight text-muted">
          market {pct(impliedOver, 1)} over
          <br />
          <span className="text-faint">model {pct(prediction.over25, 1)}</span>
        </span>
      </div>
    </div>
  );
}

export function OddsBoardPanel({
  board,
  prediction,
  match,
}: {
  board: OddsBoard;
  prediction: Prediction;
  match: Match;
}) {
  const books = board.books.filter((b) => b.home && b.draw && b.away);

  if (!books.length) {
    return (
      <Empty
        title="No prices published"
        detail="The feed carries no bookmaker line on this fixture yet. Prices usually appear a few days out."
      />
    );
  }

  const best = bestPrices(books);
  const sharpest = books[0];

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[380px] border-collapse">
          <Header match={match} />
          <tbody>
            {books.map((book) => (
              <tr key={book.source} className="border-t border-line">
                <td className="px-3 py-2 text-[12px] font-medium text-silver sm:px-4">
                  {book.source}
                  {book.inPlay && (
                    <span className="ml-1.5 align-middle text-[10px] font-normal text-faint">
                      in-play
                    </span>
                  )}
                </td>
                {OUTCOMES.map((key) => (
                  <PriceCell
                    key={key}
                    price={book[key]}
                    display={book.display?.[key]}
                    best={books.length > 1 && book[key] === best[key]}
                  />
                ))}
                <td className="px-3 py-2 text-right text-[11.5px] tabular text-muted sm:px-4">
                  {book.overround ? `${((book.overround - 1) * 100).toFixed(1)}%` : '—'}
                </td>
              </tr>
            ))}

            {/* The model's own line, written in the same units as the rows
                above it: the price at which its probability breaks even. */}
            <tr className="border-t border-line-strong bg-neon/[0.04]">
              <td className="px-3 py-2 text-[12px] font-semibold text-neon sm:px-4">
                MatchMetricz
              </td>
              {OUTCOMES.map((key) => (
                <td key={key} className="px-1.5 py-2 text-center sm:px-2.5">
                  <span className="inline-flex min-w-[52px] flex-col items-center px-2 py-1 leading-none">
                    <span className="text-[13px] font-semibold tabular text-chalk">
                      {fairPrice(prediction.probabilities[key])}
                    </span>
                    <span className="mt-[3px] text-[9.5px] tabular text-faint">
                      {pct(prediction.probabilities[key], 0)}
                    </span>
                  </span>
                </td>
              ))}
              <td className="px-3 py-2 text-right text-[11.5px] tabular text-faint sm:px-4">0.0%</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="border-t border-line">
        <EdgeStrip prediction={prediction} sharpest={sharpest} />
      </div>

      <Totals books={books} prediction={prediction} />

      <p className="border-t border-line px-3 py-3 text-[11.5px] leading-relaxed text-faint sm:px-4">
        {books.length === 1
          ? 'One price is all the free feed carries on this fixture.'
          : `${books.length} prices, longest on each outcome highlighted.`}{' '}
        Books are numbered by margin rather than named — margin being what the book keeps, the
        amount by which its three prices add up to more than a certainty. The model&apos;s row is
        its break-even price, and the comparison strips that margin out of Book 1 first so the two
        sit in the same units. A gap is not a finding: the closing market is usually the sharper
        forecaster, and our own backtest says so.
      </p>
    </div>
  );
}
