/** Normalized domain model. Every provider adapter converts into these shapes,
 *  so the UI and the model never see a provider's own vocabulary. */

export type LeagueId =
  | 'eredivisie'
  | 'premier-league'
  | 'la-liga'
  | 'bundesliga'
  | 'serie-a'
  | 'ligue-1'
  | 'champions-league'
  | 'europa-league'
  | 'conference-league'
  | 'championship'
  | 'primeira-liga'
  | 'super-lig';

export type MatchState = 'pre' | 'live' | 'post' | 'postponed';

export interface Team {
  /** Our stable slug, e.g. "psv" — resolved through the alias table. */
  id: string;
  name: string;
  shortName: string;
  abbreviation?: string;
  crest?: string;
  /** Club colours as `#rrggbb`, where the source publishes them. Used for the
   *  shirts on the pitch view and nowhere else — the rest of the interface is
   *  one palette on purpose. */
  color?: string;
  altColor?: string;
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
  /** Elapsed minutes as a number, for the in-play model. */
  minute?: number;
  /** Period: 1 first half, 2 second half, 3+ extra time. */
  period?: number;
  /** Dismissals so far, which change both sides' scoring rates sharply. */
  redCards?: { home: number; away: number };
  statusDetail?: string;
  venue?: string;
  home: Team;
  away: Team;
  score?: MatchScore;
  /** Set once the match is finished. */
  result?: '1' | 'X' | '2';
  matchday?: number;
  season?: number;
  /** The one price the scoreboard carries, margin already stripped.
   *
   *  Fixture lists get their matches from the scoreboard and match pages get
   *  theirs from the summary endpoint. Both feeds price the fixture, so a
   *  list that ignored its own price predicted without the market while the
   *  match page predicted with it, and the same fixture read differently
   *  depending on which page you opened. */
  market?: MarketOdds;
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
  /** A position, never an operator: "Book 1", "Book 2", or "Market" when
   *  there is only one. The firm behind a price is read but never published. */
  source: string;
  /** True for an operator's in-play line, which is not comparable with a
   *  pre-match one and is labelled as such. */
  inPlay?: boolean;
  /** Decimal odds as published. */
  home?: number;
  draw?: number;
  away?: number;
  /** The book's own notation where it differs — UK books quote 11/20, not 1.55. */
  display?: { home?: string; draw?: string; away?: string };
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
  /** Present only while a match is being played. The probabilities above stay
   *  the pre-match call — that is what the track record grades — and this is
   *  the same model conditioned on the score and the clock. */
  live?: LivePrediction;
  modelVersion: string;
}

export interface LivePrediction {
  minute: number;
  minutesLeft: number;
  score: MatchScore;
  redCards: { home: number; away: number };
  probabilities: { home: number; draw: number; away: number };
  /** Expected final score, goals already scored included. */
  expectedFinal: { home: number; away: number };
  /** Goals still to come, on current rates. */
  remainingGoals: { home: number; away: number };
  topScorelines: Scoreline[];
  /** Movement in each outcome since kick-off, in probability points. */
  swing: { home: number; draw: number; away: number };
}

export interface LineupPlayer {
  id?: string;
  name: string;
  jersey?: string;
  /** Position abbreviation as the source gives it: G, CD-L, RB, AM-R, F.
   *  The lane suffix is what lets us place a player on the pitch rather than
   *  in a list, so it is kept verbatim and decoded at render time. */
  position?: string;
  starter: boolean;
  subbedIn?: boolean;
  subbedOut?: boolean;
  /** Minute the substitution happened, where the source gives it. */
  subMinute?: number;
  /** What the player has actually done in this match. Zero until kick-off. */
  stats?: PlayerMatchStats;
}

/** Only the figures a reader can check against the match itself. No ratings:
 *  every public rating is somebody's proprietary model and we do not have one
 *  for players. */
export interface PlayerMatchStats {
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  shots: number;
  shotsOnTarget: number;
  saves: number;
}

export interface TeamLineup {
  teamId: string;
  formation?: string;
  starters: LineupPlayer[];
  bench: LineupPlayer[];
}

export interface Lineups {
  home?: TeamLineup;
  away?: TeamLineup;
  /** ESPN publishes these roughly an hour before kick-off. */
  confirmed: boolean;
}

/** Every bookmaker price we could find on one fixture, newest first.
 *
 *  Prices only. We carry no affiliate links and no bet-slip deep links: the
 *  feed offers them and we drop them on the floor. */
export interface OddsBoard {
  books: MarketOdds[];
  fetchedAt: string;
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
  /** football-data.co.uk started shipping HxG/AxG in 2026/27 and the columns
   *  are complete in all six leagues we read (checked 2026-12-10: 791 of 791
   *  rows). They are absent from every earlier season, so there is not yet
   *  enough history to walk an xG-based fit forward against. Parsed and
   *  carried; not fed to the model until it can be graded. */
  homeXg?: number;
  awayXg?: number;
  /** Shots and shots on target. Present in every season we use, and a far
   *  less noisy signal of a side's strength than the goals themselves. */
  homeShots?: number;
  awayShots?: number;
  homeShotsOnTarget?: number;
  awayShotsOnTarget?: number;
  homeCorners?: number;
  awayCorners?: number;
  homeRed?: number;
  awayRed?: number;
  /** Closing odds, where the CSV carried them. */
  oddsHome?: number;
  oddsDraw?: number;
  oddsAway?: number;
}
