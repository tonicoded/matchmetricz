/** Cross-league strength for European club competition.
 *
 *  A domestic fit rates every club against its own league, so on its own it
 *  says nothing about whether the Eredivisie champions would beat a mid-table
 *  LaLiga side: each league's teams are rated around their own average. Fed
 *  straight into a Conference League fixture, that made Ajax 85% favourites
 *  against Getafe and gave a club from Gibraltar a 22% chance away at Monaco.
 *
 *  European results are the only games in which leagues meet, so they decide
 *  the exchange rate. The fit keeps every modelled club's domestic attack and
 *  defence and estimates, from those games alone:
 *
 *  - one strength offset per league we model (the Premier League is 0), which
 *    raises a club's attack and lowers the goals it concedes by the same
 *    factor when it plays abroad;
 *  - one rating per club from anywhere else, from its European games only,
 *    shrunk towards a shared mean for such clubs so a side with four
 *    qualifiers is not rated on four results;
 *  - the scoring level and home advantage of European football.
 *
 *  Poisson likelihood, weighted towards recent seasons, with a ridge penalty
 *  on everything that would otherwise chase noise. Measured walk-forward on
 *  two seasons of European games in `scripts/europe-eval.ts`. */

import type { HistoricalMatch, LeagueId } from '../types';
import type { LeagueFit, TeamStrength } from './dixon-coles';
import type { CupResult } from '../providers/europe';

export interface EuropeFit {
  /** log strength per modelled league; the Premier League is the reference. */
  offsets: Map<string, number>;
  /** log strength per club from outside the modelled leagues. */
  clubs: Map<string, { rating: number; games: number }>;
  level: number;
  home: number;
  outsideAttack: number;
  outsideDefence: number;
  matches: number;
}

export const EUROPE_DEFAULTS = {
  /** Per day: a half-life near four years. Swept 0.0003-0.003 walk-forward;
   *  slower was better down to about here, faster clearly worse. */
  decay: 0.0005,
  /** Ridge on an outside club's rating, in weighted-match units. */
  clubPrior: 3,
  /** Ridge on a league offset. Light: there are hundreds of games per league. */
  leaguePrior: 2,
  iterations: 1500,
};

const REFERENCE = 'premier-league';

/** Each club's league, from its most recent domestic match. */
export function leagueOfClubs(matches: HistoricalMatch[]): Map<string, LeagueId> {
  const out = new Map<string, { league: LeagueId; date: string }>();
  for (const m of matches) {
    for (const team of [m.homeTeam, m.awayTeam]) {
      const seen = out.get(team);
      if (!seen || m.date > seen.date) out.set(team, { league: m.leagueId, date: m.date });
    }
  }
  return new Map([...out].map(([team, v]) => [team, v.league]));
}

export function fitEurope(
  domestic: LeagueFit,
  leagueOf: Map<string, string>,
  results: CupResult[],
  options: Partial<typeof EUROPE_DEFAULTS> & { asOf?: Date } = {},
): EuropeFit {
  const { decay, clubPrior, leaguePrior, iterations } = { ...EUROPE_DEFAULTS, ...options };
  const asOf = (options.asOf ?? new Date()).getTime();
  const games = results.filter((r) => new Date(r.date).getTime() < asOf && r.homeTeam !== r.awayTeam);

  // Parameter layout: [level, home, outsideAttack, outsideDefence, ...leagues, ...clubs]
  const leagues = [...new Set([...leagueOf.values()])].filter((l) => l !== REFERENCE);
  const leagueIndex = new Map(leagues.map((l, i) => [l, 4 + i]));
  const outside = new Map<string, number>();
  const known = (team: string) => domestic.teams.has(team) && leagueOf.has(team);
  for (const g of games) {
    for (const t of [g.homeTeam, g.awayTeam]) {
      if (!known(t) && !outside.has(t)) outside.set(t, 4 + leagues.length + outside.size);
    }
  }
  const size = 4 + leagues.length + outside.size;
  const theta = new Float64Array(size);
  theta[0] = Math.log(1.3);
  theta[1] = 0.25;
  theta[2] = -0.2;
  theta[3] = 0.2;

  type Side = { base: number; att: number; def: number; sign: number; outside: boolean };
  const sideOf = (team: string): Side => {
    if (known(team)) {
      const s = domestic.teams.get(team)!;
      const league = leagueOf.get(team)!;
      return { base: 0, att: Math.log(s.attack), def: Math.log(s.defence), sign: leagueIndex.get(league) ?? -1, outside: false };
    }
    return { base: 0, att: 0, def: 0, sign: outside.get(team)!, outside: true };
  };

  const rows = games.map((g) => ({
    h: sideOf(g.homeTeam),
    a: sideOf(g.awayTeam),
    yh: g.homeGoals,
    ya: g.awayGoals,
    w: Math.exp(-decay * Math.max(0, (asOf - new Date(g.date).getTime()) / 86_400_000)),
  }));
  const counts = new Map<number, number>();
  for (const r of rows) {
    for (const s of [r.h, r.a]) if (s.outside) counts.set(s.sign, (counts.get(s.sign) ?? 0) + r.w);
  }

  // log attack and log defence of a side under the current parameters.
  const attOf = (s: Side) => (s.outside ? theta[2] + theta[s.sign] : s.att + (s.sign >= 0 ? theta[s.sign] : 0));
  const defOf = (s: Side) => (s.outside ? theta[3] - theta[s.sign] : s.def - (s.sign >= 0 ? theta[s.sign] : 0));

  // Adam on the penalised negative log-likelihood.
  const m = new Float64Array(size);
  const v = new Float64Array(size);
  const grad = new Float64Array(size);
  const lr = 0.03;
  for (let it = 1; it <= iterations; it += 1) {
    grad.fill(0);
    for (const r of rows) {
      const lh = Math.exp(theta[0] + theta[1] + attOf(r.h) + defOf(r.a));
      const la = Math.exp(theta[0] + attOf(r.a) + defOf(r.h));
      const gh = r.w * (lh - r.yh);
      const ga = r.w * (la - r.ya);
      grad[0] += gh + ga;
      grad[1] += gh;
      // The home side's strength raises its own goals and lowers the away side's.
      if (r.h.sign >= 0) grad[r.h.sign] += gh - ga;
      if (r.a.sign >= 0) grad[r.a.sign] += ga - gh;
      if (r.h.outside) {
        grad[2] += gh;
        grad[3] += ga;
      }
      if (r.a.outside) {
        grad[2] += ga;
        grad[3] += gh;
      }
    }
    for (const [, i] of leagueIndex) grad[i] += leaguePrior * theta[i];
    for (const [, i] of outside) grad[i] += clubPrior * theta[i];
    for (let i = 0; i < size; i += 1) {
      m[i] = 0.9 * m[i] + 0.1 * grad[i];
      v[i] = 0.999 * v[i] + 0.001 * grad[i] * grad[i];
      const mh = m[i] / (1 - 0.9 ** it);
      const vh = v[i] / (1 - 0.999 ** it);
      theta[i] -= (lr * mh) / (Math.sqrt(vh) + 1e-8);
    }
  }

  return {
    offsets: new Map([[REFERENCE, 0], ...leagues.map((l) => [l, theta[leagueIndex.get(l)!]] as [string, number])]),
    clubs: new Map([...outside].map(([team, i]) => [team, { rating: theta[i], games: counts.get(i) ?? 0 }])),
    level: theta[0],
    home: theta[1],
    outsideAttack: theta[2],
    outsideDefence: theta[3],
    matches: rows.length,
  };
}

/** The domestic fit restated on one European scale, ready for `predictFrom`.
 *  A club we have never seen at all keeps the shared outside-club mean. */
export function europeanLeagueFit(domestic: LeagueFit, europe: EuropeFit, leagueOf: Map<string, string>): LeagueFit {
  const teams = new Map<string, TeamStrength>();
  for (const [id, s] of domestic.teams) {
    const offset = europe.offsets.get(leagueOf.get(id) ?? '') ?? 0;
    teams.set(id, {
      teamId: id,
      attack: Math.exp(europe.level + Math.log(s.attack) + offset),
      defence: Math.exp(Math.log(s.defence) - offset),
      matches: s.matches,
      weight: s.weight,
    });
  }
  for (const [id, c] of europe.clubs) {
    if (teams.has(id)) continue;
    teams.set(id, {
      teamId: id,
      attack: Math.exp(europe.level + europe.outsideAttack + c.rating),
      defence: Math.exp(europe.outsideDefence - c.rating),
      matches: Math.round(c.games),
      weight: c.games,
    });
  }
  return {
    ...domestic,
    leagueId: 'europe',
    teams,
    homeAdvantage: Math.exp(europe.home),
    fallback: {
      teamId: 'average',
      attack: Math.exp(europe.level + europe.outsideAttack),
      defence: Math.exp(europe.outsideDefence),
      matches: 0,
      weight: 0,
    },
  };
}
