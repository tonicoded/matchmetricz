/** Walk-forward evaluation.
 *
 *  For every completed match we refit the model on matches that finished
 *  *before* its kickoff, predict it, and score the forecast. Nothing from the
 *  future is ever visible to a prediction, which is the only way these numbers
 *  mean anything. Refitting on every match would be slow, so the fit is
 *  rebuilt in weekly steps and reused across the matches inside that week —
 *  still strictly backwards-looking.
 *
 *  This module is what `npm run backtest` reports: the figures
 *  shown there are produced here, not stored and not hand-written. */

import type { HistoricalMatch, LeagueId } from '../types';
import { fitLeague } from './dixon-coles';
import { buildElo } from './elo';
import { formOf, headToHead, restDays, tableBefore, venueSplit } from './features';
import { blend } from './blend';
import { brier, logLoss, normalize } from './poisson';
import { removeMargin } from '../providers/espn';

export interface BacktestRow {
  leagueId: LeagueId;
  date: string;
  homeTeam: string;
  awayTeam: string;
  probabilities: [number, number, number];
  outcome: 0 | 1 | 2;
  predicted: 0 | 1 | 2;
  hit: boolean;
  brier: number;
  logLoss: number;
  /** Margin-free market probabilities from the CSV's opening odds, if
   *  present. Opening, not closing: that is the price we could actually have
   *  seen when the prediction was made. */
  market?: [number, number, number];
  marketHit?: boolean;
  marketBrier?: number;
}

export interface BacktestMetrics {
  scope: string;
  matches: number;
  correct: number;
  accuracy: number;
  brier: number;
  logLoss: number;
  baselineAccuracy?: number;
  baselineBrier?: number;
  /** Accuracy of "always pick the home team", the simplest benchmark there is. */
  alwaysHomeAccuracy: number;
}

export interface BacktestOptions {
  /** Only score matches on or after this date. */
  from: Date;
  /** Days between refits. */
  stepDays?: number;
  /** Seasons of history the model may see at each step. */
  useMarket?: boolean;
}

const WEEK = 7 * 86_400_000;

function outcomeIndex(match: HistoricalMatch): 0 | 1 | 2 {
  return match.homeGoals > match.awayGoals ? 0 : match.homeGoals === match.awayGoals ? 1 : 2;
}

/** Runs the walk-forward evaluation over one league's history. */
export function backtestLeague(
  leagueId: LeagueId,
  matches: HistoricalMatch[],
  options: BacktestOptions,
): BacktestRow[] {
  const stepMs = (options.stepDays ?? 7) * 86_400_000;
  const ordered = [...matches].sort((a, b) => a.date.localeCompare(b.date));
  const scored = ordered.filter((m) => new Date(m.date).getTime() >= options.from.getTime());
  if (!scored.length) return [];

  const rows: BacktestRow[] = [];
  let fitBoundary = 0;
  let fit: ReturnType<typeof fitLeague> | null = null;
  let elo: ReturnType<typeof buildElo> | null = null;
  let past: HistoricalMatch[] = [];

  for (const match of scored) {
    const kickoff = new Date(match.date);
    const time = kickoff.getTime();

    if (!fit || !elo || time >= fitBoundary) {
      // Refit using only what had finished before this kickoff.
      past = ordered.filter((m) => new Date(m.date).getTime() < time);
      if (past.length < 60) continue; // not enough to fit anything meaningful
      fit = fitLeague(leagueId, past, { asOf: kickoff });
      elo = buildElo(past, {}, kickoff);
      fitBoundary = time + stepMs;
    }

    const market =
      options.useMarket !== false
        ? removeMargin(match.oddsHome, match.oddsDraw, match.oddsAway)
        : undefined;

    const prediction = blend({
      fit,
      elo,
      homeId: match.homeTeam,
      awayId: match.awayTeam,
      homeForm: formOf(past, match.homeTeam, kickoff),
      awayForm: formOf(past, match.awayTeam, kickoff),
      homeVenue: venueSplit(past, match.homeTeam, 'home', kickoff),
      awayVenue: venueSplit(past, match.awayTeam, 'away', kickoff),
      h2h: headToHead(past, match.homeTeam, match.awayTeam, kickoff),
      homeRest: restDays(past, match.homeTeam, kickoff),
      awayRest: restDays(past, match.awayTeam, kickoff),
      table: tableBefore(past, kickoff),
      market: market
        ? {
            source: 'football-data.co.uk opening odds',
            home: match.oddsHome,
            draw: match.oddsDraw,
            away: match.oddsAway,
            implied: market.implied,
            overround: market.overround,
            fetchedAt: match.date,
          }
        : undefined,
    });

    const probabilities = normalize([
      prediction.probabilities.home,
      prediction.probabilities.draw,
      prediction.probabilities.away,
    ]) as [number, number, number];
    const outcome = outcomeIndex(match);
    const predicted = probabilities.indexOf(Math.max(...probabilities)) as 0 | 1 | 2;

    const marketVector = market
      ? ([market.implied.home, market.implied.draw, market.implied.away] as [number, number, number])
      : undefined;
    const marketPick = marketVector
      ? (marketVector.indexOf(Math.max(...marketVector)) as 0 | 1 | 2)
      : undefined;

    rows.push({
      leagueId,
      date: match.date,
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
      probabilities,
      outcome,
      predicted,
      hit: predicted === outcome,
      brier: brier(probabilities, outcome),
      logLoss: logLoss(probabilities, outcome),
      market: marketVector,
      marketHit: marketPick === undefined ? undefined : marketPick === outcome,
      marketBrier: marketVector ? brier(marketVector, outcome) : undefined,
    });
  }

  return rows;
}

export function summarize(scope: string, rows: BacktestRow[]): BacktestMetrics {
  if (!rows.length) {
    return { scope, matches: 0, correct: 0, accuracy: 0, brier: 0, logLoss: 0, alwaysHomeAccuracy: 0 };
  }
  const correct = rows.filter((r) => r.hit).length;
  const withMarket = rows.filter((r) => r.market);
  return {
    scope,
    matches: rows.length,
    correct,
    accuracy: correct / rows.length,
    brier: rows.reduce((s, r) => s + r.brier, 0) / rows.length,
    logLoss: rows.reduce((s, r) => s + r.logLoss, 0) / rows.length,
    baselineAccuracy: withMarket.length
      ? withMarket.filter((r) => r.marketHit).length / withMarket.length
      : undefined,
    baselineBrier: withMarket.length
      ? withMarket.reduce((s, r) => s + (r.marketBrier ?? 0), 0) / withMarket.length
      : undefined,
    alwaysHomeAccuracy: rows.filter((r) => r.outcome === 0).length / rows.length,
  };
}

/** Reliability curve: in buckets of forecast probability, how often did the
 *  thing actually happen? A well-calibrated model sits on the diagonal. */
export function calibration(rows: BacktestRow[], buckets = 10) {
  const bins = Array.from({ length: buckets }, (_, i) => ({
    bucket: `${Math.round((i / buckets) * 100)}–${Math.round(((i + 1) / buckets) * 100)}%`,
    predictedSum: 0,
    actual: 0,
    count: 0,
  }));

  for (const row of rows) {
    for (let outcome = 0; outcome < 3; outcome += 1) {
      const p = row.probabilities[outcome];
      const index = Math.min(buckets - 1, Math.floor(p * buckets));
      bins[index].predictedSum += p;
      bins[index].actual += row.outcome === outcome ? 1 : 0;
      bins[index].count += 1;
    }
  }

  return bins
    .filter((bin) => bin.count > 0)
    .map((bin) => ({
      bucket: bin.bucket,
      predicted: bin.predictedSum / bin.count,
      actual: bin.actual / bin.count,
      count: bin.count,
    }));
}
