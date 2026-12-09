/** Fits a time-weighted Dixon-Coles goals model for one league.
 *
 *  λ_home = attack(home) · defence(away) · homeAdvantage
 *  λ_away = attack(away) · defence(home)
 *
 *  Strengths are fitted by weighted multiplicative scaling, which is the exact
 *  coordinate-wise MLE step for a log-link Poisson model and converges in a few
 *  dozen passes — fast enough to fit on a cold request, no training job needed.
 *  Rho (the low-score correction) is then found by golden-section search on the
 *  weighted Dixon-Coles log-likelihood. */

import type { HistoricalMatch } from '../types';
import { scoreMatrix, tau } from './poisson';

export interface TeamStrength {
  teamId: string;
  attack: number;
  defence: number;
  matches: number;
  /** Effective sample size after time decay — low means "treat with care". */
  weight: number;
}

export interface LeagueFit {
  leagueId: string;
  teams: Map<string, TeamStrength>;
  homeAdvantage: number;
  rho: number;
  /** League-average goals per team per match, used to regress thin teams. */
  baseline: number;
  matches: number;
  fittedAt: string;
  /** Mean weighted log-likelihood per match — a fit-quality readout. */
  logLikelihood: number;
}

export interface FitOptions {
  /** Exponential decay per day. The sweep in `scripts/tune.ts` settles on a
   *  gentle 0.0008 — roughly a two-and-a-half-year half-life. Harsher decay
   *  reads too much into a hot streak and scores worse out of sample. */
  decay?: number;
  iterations?: number;
  /** Pull on thin-sample teams towards the league average, in match units.
   *  Heavy on purpose: a promoted side with six games played should not be
   *  modelled as a juggernaut because it beat two poor teams. */
  prior?: number;
  asOf?: Date;
}

/** Fit hyper-parameters. Tuned by `scripts/tune.ts` against the walk-forward
 *  backtest; `setFitDefaults` exists only for that sweep. */
export const FIT_DEFAULTS = { decay: 0.0008, iterations: 60, prior: 26 };
export function setFitDefaults(overrides: Partial<typeof FIT_DEFAULTS>) {
  Object.assign(FIT_DEFAULTS, overrides);
}
const DEFAULTS = FIT_DEFAULTS;

function decayWeight(date: string, asOf: number, decay: number): number {
  const days = (asOf - new Date(date).getTime()) / 86_400_000;
  if (days < 0) return 0;
  return Math.exp(-decay * days);
}

/** Weighted Dixon-Coles log-likelihood, used to pick rho and to report fit. */
function weightedLogLikelihood(
  matches: HistoricalMatch[],
  weights: number[],
  strengths: Map<string, TeamStrength>,
  homeAdvantage: number,
  rho: number,
): number {
  let total = 0;
  let weightSum = 0;
  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i];
    const w = weights[i];
    if (w <= 1e-6) continue;
    const home = strengths.get(m.homeTeam);
    const away = strengths.get(m.awayTeam);
    if (!home || !away) continue;
    const lh = home.attack * away.defence * homeAdvantage;
    const la = away.attack * home.defence;
    const correction = tau(m.homeGoals, m.awayGoals, lh, la, rho);
    if (correction <= 0) return -Infinity;
    const ll =
      m.homeGoals * Math.log(lh) - lh + m.awayGoals * Math.log(la) - la + Math.log(correction);
    total += w * ll;
    weightSum += w;
  }
  return weightSum > 0 ? total / weightSum : -Infinity;
}

function goldenSection(f: (x: number) => number, low: number, high: number, iterations = 24): number {
  const phi = (Math.sqrt(5) - 1) / 2;
  let a = low;
  let b = high;
  let c = b - phi * (b - a);
  let d = a + phi * (b - a);
  let fc = f(c);
  let fd = f(d);
  for (let i = 0; i < iterations; i += 1) {
    if (fc > fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - phi * (b - a);
      fc = f(c);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + phi * (b - a);
      fd = f(d);
    }
  }
  return (a + b) / 2;
}

export function fitLeague(
  leagueId: string,
  matches: HistoricalMatch[],
  options: FitOptions = {},
): LeagueFit {
  const { decay, iterations, prior } = { ...DEFAULTS, ...options };
  const asOf = (options.asOf ?? new Date()).getTime();

  const usable = matches.filter(
    (m) => m.homeTeam && m.awayTeam && Number.isFinite(m.homeGoals) && Number.isFinite(m.awayGoals),
  );
  const weights = usable.map((m) => decayWeight(m.date, asOf, decay));

  const teamIds = [...new Set(usable.flatMap((m) => [m.homeTeam, m.awayTeam]))];
  const strengths = new Map<string, TeamStrength>(
    teamIds.map((id) => [id, { teamId: id, attack: 1, defence: 1, matches: 0, weight: 0 }]),
  );

  // Weighted totals per team, computed once.
  const scored = new Map<string, number>();
  const conceded = new Map<string, number>();
  let weightTotal = 0;
  let goalTotal = 0;
  for (let i = 0; i < usable.length; i += 1) {
    const m = usable[i];
    const w = weights[i];
    if (w <= 1e-6) continue;
    scored.set(m.homeTeam, (scored.get(m.homeTeam) ?? 0) + w * m.homeGoals);
    scored.set(m.awayTeam, (scored.get(m.awayTeam) ?? 0) + w * m.awayGoals);
    conceded.set(m.homeTeam, (conceded.get(m.homeTeam) ?? 0) + w * m.awayGoals);
    conceded.set(m.awayTeam, (conceded.get(m.awayTeam) ?? 0) + w * m.homeGoals);
    const home = strengths.get(m.homeTeam)!;
    const away = strengths.get(m.awayTeam)!;
    home.matches += 1;
    away.matches += 1;
    home.weight += w;
    away.weight += w;
    weightTotal += 2 * w;
    goalTotal += w * (m.homeGoals + m.awayGoals);
  }

  const baseline = weightTotal > 0 ? goalTotal / weightTotal : 1.4;
  let homeAdvantage = 1.25;

  if (!usable.length || weightTotal <= 0) {
    return {
      leagueId,
      teams: strengths,
      homeAdvantage,
      rho: 0,
      baseline,
      matches: 0,
      fittedAt: new Date().toISOString(),
      logLikelihood: Number.NaN,
    };
  }

  // A regularisation pseudo-match pulls thin teams towards the league average,
  // which stops a promoted side with four games played from dominating a fit.
  const priorWeight = prior;

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    // --- attack ---
    const attackDenominator = new Map<string, number>();
    for (let i = 0; i < usable.length; i += 1) {
      const m = usable[i];
      const w = weights[i];
      if (w <= 1e-6) continue;
      const home = strengths.get(m.homeTeam)!;
      const away = strengths.get(m.awayTeam)!;
      attackDenominator.set(
        m.homeTeam,
        (attackDenominator.get(m.homeTeam) ?? 0) + w * away.defence * homeAdvantage,
      );
      attackDenominator.set(m.awayTeam, (attackDenominator.get(m.awayTeam) ?? 0) + w * home.defence);
    }
    for (const team of strengths.values()) {
      const numerator = (scored.get(team.teamId) ?? 0) + priorWeight * baseline;
      const denominator = (attackDenominator.get(team.teamId) ?? 0) + priorWeight * baseline;
      team.attack = clamp(numerator / Math.max(1e-6, denominator), 0.25, 3.2);
    }

    // --- defence ---
    const defenceDenominator = new Map<string, number>();
    for (let i = 0; i < usable.length; i += 1) {
      const m = usable[i];
      const w = weights[i];
      if (w <= 1e-6) continue;
      const home = strengths.get(m.homeTeam)!;
      const away = strengths.get(m.awayTeam)!;
      defenceDenominator.set(m.homeTeam, (defenceDenominator.get(m.homeTeam) ?? 0) + w * away.attack);
      defenceDenominator.set(
        m.awayTeam,
        (defenceDenominator.get(m.awayTeam) ?? 0) + w * home.attack * homeAdvantage,
      );
    }
    for (const team of strengths.values()) {
      const numerator = (conceded.get(team.teamId) ?? 0) + priorWeight * baseline;
      const denominator = (defenceDenominator.get(team.teamId) ?? 0) + priorWeight * baseline;
      team.defence = clamp(numerator / Math.max(1e-6, denominator), 0.25, 3.2);
    }

    // --- home advantage ---
    let homeGoals = 0;
    let expected = 0;
    for (let i = 0; i < usable.length; i += 1) {
      const m = usable[i];
      const w = weights[i];
      if (w <= 1e-6) continue;
      homeGoals += w * m.homeGoals;
      expected += w * strengths.get(m.homeTeam)!.attack * strengths.get(m.awayTeam)!.defence;
    }
    homeAdvantage = clamp(homeGoals / Math.max(1e-6, expected), 0.9, 1.9);

    // Identifiability: hold the mean attack at 1 and push the scale into λ.
    const meanAttack = mean([...strengths.values()].map((t) => t.attack));
    const meanDefence = mean([...strengths.values()].map((t) => t.defence));
    for (const team of strengths.values()) {
      team.attack /= meanAttack;
      team.defence /= meanDefence;
    }
    const scale = Math.sqrt(meanAttack * meanDefence);
    for (const team of strengths.values()) {
      team.attack *= scale;
      team.defence *= scale;
    }
  }

  const rho = goldenSection(
    (candidate) => weightedLogLikelihood(usable, weights, strengths, homeAdvantage, candidate),
    -0.2,
    0.2,
  );

  return {
    leagueId,
    teams: strengths,
    homeAdvantage,
    rho: Number.isFinite(rho) ? rho : 0,
    baseline,
    matches: usable.length,
    fittedAt: new Date().toISOString(),
    logLikelihood: weightedLogLikelihood(usable, weights, strengths, homeAdvantage, rho),
  };
}

function clamp(value: number, low: number, high: number): number {
  if (!Number.isFinite(value)) return (low + high) / 2;
  return Math.min(high, Math.max(low, value));
}

function mean(values: number[]): number {
  if (!values.length) return 1;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Expected goals for a fixture under a fitted league model. */
export function expectedGoals(fit: LeagueFit, homeId: string, awayId: string) {
  const home = fit.teams.get(homeId);
  const away = fit.teams.get(awayId);
  // An unseen club (newly promoted, or a Champions League visitor we have no
  // domestic history for) is treated as exactly average rather than dropped.
  const average: TeamStrength = { teamId: 'average', attack: 1, defence: 1, matches: 0, weight: 0 };
  const h = home ?? average;
  const a = away ?? average;
  return {
    home: h.attack * a.defence * fit.homeAdvantage,
    away: a.attack * h.defence,
    known: { home: Boolean(home), away: Boolean(away) },
  };
}

export function fixtureMatrix(fit: LeagueFit, homeId: string, awayId: string) {
  const lambdas = expectedGoals(fit, homeId, awayId);
  return scoreMatrix(lambdas.home, lambdas.away, fit.rho);
}
