/** The public accuracy figures.
 *
 *  Without a database we cannot store a prediction at kickoff and grade it
 *  later, so we do the strictly harder thing instead: replay the season. For
 *  every finished match the model is refitted on results from before that
 *  kickoff and asked to predict it cold. No future data reaches a forecast, and
 *  no number on the page is typed in by hand.
 *
 *  If a figure here looks unimpressive, that is the point. */

import type { LeagueId, TrackRecord } from '../types';
import { LEAGUES } from '../config/leagues';
import { history } from '../providers/history';
import { memoizeFor, soft } from '../providers/http';
import { backtestLeague, calibration, summarize } from './backtest';
import type { BacktestRow } from './backtest';
import { displayName } from '../providers/names';

const WINDOW_DAYS = 180;
const OUTCOMES = ['1', 'X', '2'] as const;
const leagueCount = LEAGUES.filter((l) => l.csvDivision).length;

export async function trackRecord(windowDays = WINDOW_DAYS): Promise<TrackRecord> {
  return memoizeFor(
    `track-record:${windowDays}`,
    async () => {
      const from = new Date(Date.now() - windowDays * 86_400_000);
      const leagues = LEAGUES.filter((l) => l.csvDivision);

      const perLeague = await Promise.all(
        leagues.map(async (config) => {
          const matches = await soft(() => history(config.id, 3), [], `history ${config.id}`);
          return { config, rows: backtestLeague(config.id, matches, { from, stepDays: 7 }) };
        }),
      );

      const all = perLeague.flatMap((entry) => entry.rows);
      const overall = summarize('All leagues', all);

      const recent = [...all]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 25)
        .map((row) => ({
          matchId: `${row.leagueId}:${row.date}:${row.homeTeam}`,
          leagueId: row.leagueId as LeagueId,
          label: `${displayName(row.homeTeam)} v ${displayName(row.awayTeam)}`,
          kickoff: row.date,
          predicted: OUTCOMES[row.predicted],
          actual: OUTCOMES[row.outcome],
          probability: row.probabilities[row.predicted],
          hit: row.hit,
        }));

      return {
        updatedAt: new Date().toISOString(),
        overall: toBucket(overall),
        byLeague: perLeague
          .filter((entry) => entry.rows.length > 0)
          .map((entry) => toBucket(summarize(entry.config.name, entry.rows))),
        calibration: calibration(all),
        recent,
      };
    },
    // A run where a league's history was unreachable is still worth showing,
    // but it must not be pinned to the page for six hours: retry it shortly.
    (value) => (value.byLeague.length === leagueCount ? 21_600 : 120),
  );
}

function toBucket(metrics: ReturnType<typeof summarize>) {
  return {
    scope: metrics.scope,
    matches: metrics.matches,
    correct: metrics.correct,
    accuracy: metrics.accuracy,
    brier: metrics.brier,
    logLoss: metrics.logLoss,
    baselineAccuracy: metrics.baselineAccuracy,
    baselineBrier: metrics.baselineBrier,
  };
}

export type { BacktestRow };
