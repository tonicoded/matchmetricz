/** Turns a fitted league model plus context into the prediction we publish.
 *
 *  The Dixon-Coles fit supplies the base expected goals. Everything else —
 *  Elo, form, home/away splits, H2H, rest — nudges the *supremacy* between the
 *  two sides in log-goal space, so the result stays one coherent scoreline
 *  distribution rather than a bag of disagreeing numbers.
 *
 *  Each factor's contribution is measured by ablation: we recompute the whole
 *  model with that one nudge removed and report the difference. The weights
 *  shown in the UI are therefore real, not decorative. */

import type { MarketOdds, PredictionFactor, Scoreline } from '../types';
import { scoreMatrix, readMatrix, logPool, normalize } from './poisson';
import type { LeagueFit } from './dixon-coles';
import { expectedGoals } from './dixon-coles';
import type { EloTable } from './elo';
import { ratingOf } from './elo';
import type { H2HSummary, TablePosition, TeamForm, VenueSplit } from './features';

export const MODEL_VERSION = 'mm-1.0.0';

/** Blend weights. Tuned by `npm run backtest`, which walks forward through
 *  completed seasons and reports what each setting is worth. */
export const BLEND: {
  eloPerHundred: number;
  formPerPpg: number;
  h2hTilt: number;
  venuePerPpg: number;
  restPerDay: number;
  tablePerTenPlaces: number;
  marketWeight: number;
  minMatchesForFullWeight: number;
  temperature: number;
} = {
  /** Goal-supremacy per 100 Elo points of rating gap. */
  eloPerHundred: 0.06,
  /** Goal-supremacy per point-per-game of recent form difference. */
  formPerPpg: 0.04,
  /** Goal-supremacy per unit of decayed head-to-head tilt. H2H is noisy. */
  h2hTilt: 0.08,
  /** Goal-supremacy per point-per-game of home/away venue split difference. */
  venuePerPpg: 0.03,
  /** Goal-supremacy per day of rest advantage, capped at three days. */
  restPerDay: 0.008,
  /** Goal-supremacy per 10 league places of table separation. */
  tablePerTenPlaces: 0.05,
  /** How much the margin-free market price counts in the final pool.
   *  Swept on two disjoint windows and monotonic all the way to 1, where the
   *  prediction simply *is* the bookmaker's number. 0.75 takes more than half
   *  the available gain on both windows (-0.0031 and -0.0013 Brier against
   *  0.55) and still leaves the fit a quarter of the log-odds, which is the
   *  part that reads a squad rather than a price. Only fixtures that are
   *  actually priced are affected; an unpriced one is pure fit. */
  marketWeight: 0.75,
  /** Shrink everything towards the base fit when the sample is thin. */
  minMatchesForFullWeight: 5,
  /** Final sharpening. Above 1 pushes probabilities away from a third each,
   *  below 1 pulls them towards it. The calibration table is the readout: a
   *  model that is right 68% of the time when it says 65% is underconfident,
   *  and one number fixes that across the board without touching the inputs.
   *  1 leaves the pooled probabilities exactly as they come out. */
  temperature: 1,
};

/** Used only by the tuning script, which sweeps these against the backtest. */
export function setBlend(overrides: Partial<typeof BLEND>) {
  Object.assign(BLEND, overrides);
}

export interface BlendInput {
  fit: LeagueFit;
  elo: EloTable;
  homeId: string;
  awayId: string;
  homeForm: TeamForm;
  awayForm: TeamForm;
  homeVenue: VenueSplit;
  awayVenue: VenueSplit;
  h2h: H2HSummary;
  homeRest: number | null;
  awayRest: number | null;
  table?: Map<string, TablePosition>;
  market?: MarketOdds;
}

interface Nudge {
  key: string;
  label: string;
  /** Signed goal-supremacy shift towards the home side. */
  supremacy: number;
  detail: string;
}

/** Scales a nudge down when the evidence behind it is thin. */
function confidenceScale(samples: number): number {
  return Math.min(1, samples / BLEND.minMatchesForFullWeight);
}

function buildNudges(input: BlendInput): Nudge[] {
  const nudges: Nudge[] = [];

  // --- Elo ---
  const homeElo = ratingOf(input.elo, input.homeId);
  const awayElo = ratingOf(input.elo, input.awayId);
  const eloGap = homeElo - awayElo;
  if (Math.abs(eloGap) > 1) {
    const games = Math.min(input.elo.games.get(input.homeId) ?? 0, input.elo.games.get(input.awayId) ?? 0);
    nudges.push({
      key: 'elo',
      label: 'Team strength (Elo)',
      supremacy: (eloGap / 100) * BLEND.eloPerHundred * confidenceScale(games),
      detail:
        eloGap > 0
          ? `Elo gap +${Math.round(eloGap)} in favour of the home side (${Math.round(homeElo)} v ${Math.round(awayElo)}).`
          : `Elo gap ${Math.round(eloGap)} against the home side (${Math.round(homeElo)} v ${Math.round(awayElo)}).`,
    });
  }

  // --- Recent form ---
  const formGap = input.homeForm.weightedPpg - input.awayForm.weightedPpg;
  if (Math.abs(formGap) > 0.01) {
    const samples = Math.min(input.homeForm.played, input.awayForm.played);
    nudges.push({
      key: 'form',
      label: 'Recent form',
      supremacy: formGap * BLEND.formPerPpg * confidenceScale(samples),
      detail: `${input.homeForm.results.join('')} v ${input.awayForm.results.join('')} over the last ${samples}. ${
        formGap > 0 ? 'The hosts' : 'The visitors'
      } are picking up ${Math.abs(formGap).toFixed(2)} more points per game.`,
    });
  }

  // --- Home / away split ---
  const venueGap = input.homeVenue.pointsPerGame - input.awayVenue.pointsPerGame;
  if (Math.abs(venueGap) > 0.01) {
    const samples = Math.min(input.homeVenue.played, input.awayVenue.played);
    nudges.push({
      key: 'venue',
      label: 'Home / away record',
      supremacy: venueGap * BLEND.venuePerPpg * confidenceScale(samples),
      detail: `At home the hosts take ${input.homeVenue.pointsPerGame.toFixed(2)} points per game; on the road the visitors take ${input.awayVenue.pointsPerGame.toFixed(
        2,
      )}.`,
    });
  }

  // --- Head to head ---
  if (input.h2h.played > 0 && Math.abs(input.h2h.tilt) > 0.01) {
    nudges.push({
      key: 'h2h',
      label: 'Head to head',
      supremacy: input.h2h.tilt * BLEND.h2hTilt * confidenceScale(input.h2h.played * 2),
      detail: `${input.h2h.played} recent meetings: ${input.h2h.homeWins}W ${input.h2h.draws}D ${input.h2h.awayWins}L for the hosts. Older meetings count less.`,
    });
  }

  // --- Rest ---
  if (input.homeRest !== null && input.awayRest !== null) {
    const restGap = Math.max(-3, Math.min(3, input.homeRest - input.awayRest));
    if (Math.abs(restGap) >= 1) {
      nudges.push({
        key: 'rest',
        label: 'Rest days',
        supremacy: restGap * BLEND.restPerDay,
        detail: `${Math.round(input.homeRest)} days' rest for the hosts against ${Math.round(
          input.awayRest,
        )} for the visitors.`,
      });
    }
  }

  // --- Table position ---
  const homeRow = input.table?.get(input.homeId);
  const awayRow = input.table?.get(input.awayId);
  if (homeRow && awayRow && homeRow.rank !== awayRow.rank) {
    const places = awayRow.rank - homeRow.rank;
    nudges.push({
      key: 'table',
      label: 'League position',
      supremacy: (places / 10) * BLEND.tablePerTenPlaces,
      detail: `${ordinal(homeRow.rank)} against ${ordinal(awayRow.rank)} after ${Math.max(
        homeRow.played,
        awayRow.played,
      )} matchdays.`,
    });
  }

  return nudges;
}

function ordinal(n: number): string {
  const suffix = n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

function applySupremacy(base: { home: number; away: number }, supremacy: number, rho: number) {
  // Split the shift evenly so total expected goals stay roughly intact.
  const half = Math.max(-0.9, Math.min(0.9, supremacy)) / 2;
  return scoreMatrix(base.home * Math.exp(half), base.away * Math.exp(-half), rho);
}

export interface BlendResult {
  probabilities: { home: number; draw: number; away: number };
  expectedGoals: { home: number; away: number };
  predictedScore: { home: number; away: number };
  topScorelines: Scoreline[];
  over25: number;
  btts: number;
  confidence: number;
  factors: PredictionFactor[];
  market?: MarketOdds;
  edge?: { home: number; draw: number; away: number };
  modelVersion: string;
}

export function blend(input: BlendInput): BlendResult {
  const base = expectedGoals(input.fit, input.homeId, input.awayId);
  const nudges = buildNudges(input);
  const totalSupremacy = nudges.reduce((sum, n) => sum + n.supremacy, 0);

  const baseMatrix = scoreMatrix(base.home, base.away, input.fit.rho);
  const fullMatrix = applySupremacy(base, totalSupremacy, input.fit.rho);
  const baseRead = readMatrix(baseMatrix);
  const fullRead = readMatrix(fullMatrix);

  // --- factor contributions, by ablation ---
  const raw: { nudge: Nudge; impact: number }[] = nudges.map((nudge) => {
    const without = readMatrix(applySupremacy(base, totalSupremacy - nudge.supremacy, input.fit.rho));
    return { nudge, impact: fullRead.home - without.home };
  });

  // --- market ---
  let probabilities = [fullRead.home, fullRead.draw, fullRead.away];
  let edge: BlendResult['edge'];
  const implied = input.market?.implied;
  if (implied) {
    const marketVector = [implied.home, implied.draw, implied.away];
    const pooled = logPool([probabilities, marketVector], [1 - BLEND.marketWeight, BLEND.marketWeight]);
    edge = {
      home: probabilities[0] - marketVector[0],
      draw: probabilities[1] - marketVector[1],
      away: probabilities[2] - marketVector[2],
    };
    raw.push({
      nudge: {
        key: 'market',
        label: 'Market price',
        supremacy: 0,
        // No operator name here either: the sentence says what the market
        // implies, not who is quoting it.
        detail: `The market implies ${(marketVector[0] * 100).toFixed(0)}% / ${(
          marketVector[1] * 100
        ).toFixed(0)}% / ${(marketVector[2] * 100).toFixed(0)}% once the margin is removed.`,
      },
      impact: pooled[0] - probabilities[0],
    });
    probabilities = pooled;
  }

  // The model's own starting point, so the panel adds up to the final number.
  const total = raw.reduce((sum, item) => sum + Math.abs(item.impact), 0);
  const factors: PredictionFactor[] = [
    {
      key: 'base',
      label: 'Attack & defence model',
      detail: `${
        input.fit.leagueId === 'europe'
          ? `Dixon-Coles fit on ${input.fit.matches} league matches, put on one European scale from four seasons of European results`
          : `Dixon-Coles fit on ${input.fit.matches} league matches with time decay`
      }: ${base.home.toFixed(
        2,
      )} v ${base.away.toFixed(2)} expected goals before any adjustment.${
        base.known.home && base.known.away ? '' : ' One side has little league history, so it is treated as average.'
      }`,
      impact: baseRead.home - 1 / 3,
      weight: 1,
    },
    ...raw
      .filter((item) => Math.abs(item.impact) > 0.0005)
      .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
      .map((item) => ({
        key: item.nudge.key,
        label: item.nudge.label,
        detail: item.nudge.detail,
        impact: item.impact,
        weight: total > 0 ? Math.abs(item.impact) / total : 0,
      })),
  ];

  // Calibration, applied last so it scales whatever the pool produced.
  if (BLEND.temperature !== 1) {
    const sharpened = probabilities.map((p) => Math.pow(Math.max(1e-9, p), BLEND.temperature));
    const total = sharpened[0] + sharpened[1] + sharpened[2];
    probabilities = sharpened.map((p) => p / total);
  }

  const finalRead = implied
    ? { ...fullRead, home: probabilities[0], draw: probabilities[1], away: probabilities[2] }
    : fullRead;

  // Confidence: how far the leading outcome sits above a three-way coin flip.
  // 0 means the model has nothing to say; 1 would mean certainty, which never
  // happens. It is a sorting aid, not a promise, and never a marketing number.
  const leader = Math.max(finalRead.home, finalRead.draw, finalRead.away);
  const confidence = Math.max(0, Math.min(1, (leader - 1 / 3) / (1 - 1 / 3)));

  return {
    probabilities: { home: finalRead.home, draw: finalRead.draw, away: finalRead.away },
    expectedGoals: fullRead.expectedGoals,
    predictedScore: fullRead.mostLikely,
    topScorelines: fullRead.topScorelines,
    over25: fullRead.over25,
    btts: fullRead.btts,
    confidence,
    factors,
    market: input.market,
    edge,
    modelVersion: MODEL_VERSION,
  };
}

export { normalize };
