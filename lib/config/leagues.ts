import type { LeagueId } from '../types';

export interface LeagueConfig {
  id: LeagueId;
  name: string;
  shortName: string;
  country: string;
  /** ESPN slug — the primary source for fixtures, scores, standings and news. */
  espn: string;
  /** football-data.co.uk division code. Null where no CSV history exists. */
  csvDivision: string | null;
  /** Google News query used for the league news feed. */
  newsQuery: string;
  /** Typical teams per season — used for sanity checks only. */
  teams: number;
  /** Identity, never status. One hue per competition, all at roughly the same
   *  lightness and saturation so seven of them in a row read as a set rather
   *  than as seven alerts. The originals were picked individually and sat at
   *  full chroma, which is most of why a filter rail looked loud. */
  accent: string;
  /** Table zones the season simulator reports on: the top `top` places and
   *  the bottom `relegation` places. Plain positions, deliberately not named
   *  after the European competitions they lead to, because those allocations
   *  change with coefficients and cup winners. Null for knockout formats. */
  zones: { top: number; relegation: number } | null;
}

/** Add a league by adding one row here. Nothing else in the app hardcodes a league.
 *
 *  The order is editorial and it matters: it decides which competition leads a
 *  list and which one `/leagues` opens on. It runs roughly by global following
 *  rather than by where this was built — the Eredivisie sat first for a while,
 *  which put Dutch football at the top of a site about European football. */
export const LEAGUES: LeagueConfig[] = [
  {
    id: 'premier-league',
    name: 'Premier League',
    shortName: 'Premier League',
    country: 'England',
    espn: 'eng.1',
    csvDivision: 'E0',
    newsQuery: 'Premier League football',
    teams: 20,
    accent: '#7D72EA',
    zones: { top: 4, relegation: 3 },
  },
  {
    id: 'champions-league',
    name: 'UEFA Champions League',
    shortName: 'Champions League',
    country: 'Europe',
    espn: 'uefa.champions',
    // No football-data.co.uk history for European competition: the model falls
    // back to cross-league Elo plus each club's domestic attack/defence fit.
    csvDivision: null,
    newsQuery: 'Champions League football',
    teams: 36,
    accent: '#5B8DEF',
    zones: null,
  },
  {
    id: 'la-liga',
    name: 'LaLiga',
    shortName: 'LaLiga',
    country: 'Spain',
    espn: 'esp.1',
    csvDivision: 'SP1',
    newsQuery: 'LaLiga football',
    teams: 20,
    accent: '#E8617A',
    zones: { top: 4, relegation: 3 },
  },
  {
    id: 'serie-a',
    name: 'Serie A',
    shortName: 'Serie A',
    country: 'Italy',
    espn: 'ita.1',
    csvDivision: 'I1',
    newsQuery: 'Serie A football',
    teams: 20,
    accent: '#35BFAE',
    zones: { top: 4, relegation: 3 },
  },
  {
    id: 'bundesliga',
    name: 'Bundesliga',
    shortName: 'Bundesliga',
    country: 'Germany',
    espn: 'ger.1',
    csvDivision: 'D1',
    newsQuery: 'Bundesliga football',
    teams: 18,
    accent: '#E05A52',
    zones: { top: 4, relegation: 2 },
  },
  {
    id: 'ligue-1',
    name: 'Ligue 1',
    shortName: 'Ligue 1',
    country: 'France',
    espn: 'fra.1',
    csvDivision: 'F1',
    newsQuery: 'Ligue 1 football',
    teams: 18,
    accent: '#4FA8DE',
    zones: { top: 4, relegation: 2 },
  },
  {
    id: 'eredivisie',
    name: 'Eredivisie',
    shortName: 'Eredivisie',
    country: 'Netherlands',
    espn: 'ned.1',
    csvDivision: 'N1',
    newsQuery: 'Eredivisie voetbal',
    teams: 18,
    accent: '#E8913F',
    zones: { top: 2, relegation: 2 },
  },
  {
    id: 'europa-league',
    name: 'UEFA Europa League',
    shortName: 'Europa League',
    country: 'Europe',
    espn: 'uefa.europa',
    // Rated like the Champions League: cross-league Elo plus each club's
    // domestic fit, for clubs from a league we model.
    csvDivision: null,
    newsQuery: 'Europa League football',
    teams: 36,
    accent: '#E8893F',
    zones: null,
  },
  {
    id: 'conference-league',
    name: 'UEFA Conference League',
    shortName: 'Conference League',
    country: 'Europe',
    espn: 'uefa.europa.conf',
    csvDivision: null,
    newsQuery: 'Conference League football',
    teams: 36,
    accent: '#3FBF7F',
    zones: null,
  },
  {
    id: 'championship',
    name: 'EFL Championship',
    shortName: 'Championship',
    country: 'England',
    espn: 'eng.2',
    csvDivision: 'E1',
    newsQuery: 'EFL Championship football',
    teams: 24,
    accent: '#8C7BD8',
    zones: { top: 2, relegation: 3 },
  },
  {
    id: 'primeira-liga',
    name: 'Primeira Liga',
    shortName: 'Primeira Liga',
    country: 'Portugal',
    espn: 'por.1',
    csvDivision: 'P1',
    newsQuery: 'Primeira Liga football',
    teams: 18,
    accent: '#4CB86A',
    zones: { top: 2, relegation: 2 },
  },
  {
    id: 'super-lig',
    name: 'Süper Lig',
    shortName: 'Süper Lig',
    country: 'Turkey',
    espn: 'tur.1',
    csvDivision: 'T1',
    newsQuery: 'Süper Lig football',
    teams: 18,
    accent: '#D9544F',
    zones: { top: 2, relegation: 3 },
  },
];

export const LEAGUE_IDS = LEAGUES.map((l) => l.id);

const byId = new Map(LEAGUES.map((l) => [l.id, l]));
const byEspn = new Map(LEAGUES.map((l) => [l.espn, l]));

export function league(id: string): LeagueConfig | undefined {
  return byId.get(id as LeagueId);
}
export function leagueByEspn(slug: string): LeagueConfig | undefined {
  return byEspn.get(slug);
}
export function isLeagueId(value: unknown): value is LeagueId {
  return typeof value === 'string' && byId.has(value as LeagueId);
}
export function requireLeague(id: string): LeagueConfig {
  const found = byId.get(id as LeagueId);
  if (!found) throw new Error(`Unknown league: ${id}`);
  return found;
}
