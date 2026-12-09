/** Normalized domain model. Every provider adapter converts into these shapes,
 *  so the UI and the model never see a provider's own vocabulary. */

export type LeagueId =
  | 'eredivisie'
  | 'premier-league'
  | 'la-liga'
  | 'bundesliga'
  | 'serie-a'
  | 'ligue-1'
  | 'champions-league';

export type MatchState = 'pre' | 'live' | 'post' | 'postponed';

export interface Team {
  /** Our stable slug, e.g. "psv" — resolved through the alias table. */
  id: string;
  name: string;
  shortName: string;
  abbreviation?: string;
  crest?: string;
  /** Provider ids we have seen for this team, keyed by provider name. */
  sourceIds?: Record<string, string>;
}

export interface MatchScore {
  home: number;
  away: number;
}

export interface Match {
  id: string;
  leagueId: LeagueId;
  /** ISO 8601 UTC kickoff. */
  kickoff: string;
  state: MatchState;
  /** Minute for live matches, e.g. "63'" or "HT". */
  clock?: string;
  statusDetail?: string;
  venue?: string;
  home: Team;
  away: Team;
  score?: MatchScore;
  /** Set once the match is finished. */
  result?: '1' | 'X' | '2';
  matchday?: number;
  season?: number;
}

export interface FormEntry {
  matchId?: string;
  date: string;
  opponent: string;
  venue: 'H' | 'A';
  goalsFor: number;
  goalsAgainst: number;
  outcome: 'W' | 'D' | 'L';
}

export interface StandingRow {
  rank: number;
  team: Team;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form?: ('W' | 'D' | 'L')[];
}

export interface Standings {
  leagueId: LeagueId;
  season: number;
  updatedAt: string;
  groups: { name: string; rows: StandingRow[] }[];
}

export interface MarketOdds {
  source: string;
  /** Decimal odds as published. */
  home?: number;
  draw?: number;
  away?: number;
  over25?: number;
  under25?: number;
  /** Margin-free implied probabilities derived from the above. */
  implied?: { home: number; draw: number; away: number };
  overround?: number;
  fetchedAt: string;
}

export interface EloRating {
  teamId: string;
  rating: number;
  /** Where the number came from: our own fit, or ClubElo. */
  source: 'internal' | 'clubelo';
  asOf: string;
}

/** One line in the "Why this prediction" panel. */
export interface PredictionFactor {
  key: string;
  label: string;
  /** Plain-language sentence shown to the reader. */
  detail: string;
  /** Signed contribution to the home side, roughly in probability points. */
  impact: number;
  /** 0..1 share of the total explained movement, for the weight bars. */
  weight: number;
}

export interface Scoreline {
  home: number;
  away: number;
  probability: number;
}

export interface Prediction {
  matchId: string;
  leagueId: LeagueId;
  generatedAt: string;
  /** True once the match has kicked off: the stored prediction is frozen. */
  frozen: boolean;
  probabilities: { home: number; draw: number; away: number };
  expectedGoals: { home: number; away: number };
  predictedScore: MatchScore;
  topScorelines: Scoreline[];
  over25: number;
  btts: number;
  /** Model confidence 0..1 — distance of the top pick from a coin flip. */
  confidence: number;
  factors: PredictionFactor[];
  market?: MarketOdds;
  /** Difference between our probability and the market's, per outcome. */
  edge?: { home: number; draw: number; away: number };
  modelVersion: string;
}

export interface NewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  image?: string;
  description?: string;
  leagueId?: LeagueId;
}

export interface TrackRecordBucket {
  scope: string;
  matches: number;
  correct: number;
  accuracy: number;
  brier: number;
  logLoss: number;
  /** Same metrics for "always back the market favourite", as a baseline. */
  baselineAccuracy?: number;
  baselineBrier?: number;
}

export interface TrackRecord {
  updatedAt: string;
  overall: TrackRecordBucket;
  byLeague: TrackRecordBucket[];
  calibration: { bucket: string; predicted: number; actual: number; count: number }[];
  recent: {
    matchId: string;
    leagueId: LeagueId;
    label: string;
    kickoff: string;
    predicted: '1' | 'X' | '2';
    actual: '1' | 'X' | '2';
    probability: number;
    hit: boolean;
  }[];
}

/** A finished match reduced to what the model needs. */
export interface HistoricalMatch {
  leagueId: LeagueId;
  date: string;
  homeTeam: string;
  awayTeam: string;
  homeGoals: number;
  awayGoals: number;
  homeXg?: number;
  awayXg?: number;
  /** Closing odds, where the CSV carried them. */
  oddsHome?: number;
  oddsDraw?: number;
  oddsAway?: number;
}
