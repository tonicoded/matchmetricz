/** What happened inside a match, from ESPN's summary: every shot with its
 *  pitch coordinates, the key events, corners and the team statistics.
 *
 *  Pure parsing: takes the raw summary payload and returns our own shapes.
 *  The commentary feed is complete (its shot count matches the box score),
 *  and each shot carries where it was struck from on a 0-100 grid with the
 *  attacking team always moving towards x = 100. */

export type Side = 'home' | 'away';

export type ShotOutcome = 'goal' | 'saved' | 'missed' | 'blocked' | 'woodwork';
export type BodyPart = 'head' | 'foot' | 'other';
export type Situation = 'open' | 'corner' | 'set-piece' | 'free-kick' | 'penalty' | 'fast-break';

export interface Shot {
  /** Minutes elapsed, continuous: 47.5 is half a minute into the 48th. */
  minute: number;
  clock: string;
  side: Side;
  player: string;
  /** 0-100 along the pitch towards the goal being attacked. */
  x: number;
  /** 0-100 across the pitch. */
  y: number;
  outcome: ShotOutcome;
  body: BodyPart;
  situation: Situation;
  text: string;
  /** Filled in by the xG model. */
  xg: number;
}

export type EventKind = 'goal' | 'own-goal' | 'penalty-goal' | 'yellow' | 'red' | 'sub' | 'half-time' | 'full-time';

export interface MatchEvent {
  minute: number;
  clock: string;
  kind: EventKind;
  side?: Side;
  /** For goals: the score after it. */
  score?: { home: number; away: number };
  players: string[];
  text: string;
}

export interface StatLine {
  key: string;
  label: string;
  home: number;
  away: number;
  /** Shown as a percentage. */
  percent?: boolean;
}

export interface MatchCentre {
  shots: Shot[];
  events: MatchEvent[];
  corners: { minute: number; side: Side }[];
  stats: StatLine[];
  /** Last minute the feed has reached. */
  lastMinute: number;
}

const STAT_ORDER: { key: string; label: string; percent?: boolean }[] = [
  { key: 'possessionPct', label: 'Possession', percent: true },
  { key: 'totalShots', label: 'Shots' },
  { key: 'shotsOnTarget', label: 'Shots on target' },
  { key: 'blockedShots', label: 'Shots blocked' },
  { key: 'wonCorners', label: 'Corners' },
  { key: 'totalPasses', label: 'Passes' },
  { key: 'passPct', label: 'Pass accuracy', percent: true },
  { key: 'totalCrosses', label: 'Crosses' },
  { key: 'totalTackles', label: 'Tackles' },
  { key: 'interceptions', label: 'Interceptions' },
  { key: 'saves', label: 'Saves' },
  { key: 'foulsCommitted', label: 'Fouls' },
  { key: 'offsides', label: 'Offsides' },
  { key: 'yellowCards', label: 'Yellow cards' },
  { key: 'redCards', label: 'Red cards' },
];

type Raw = Record<string, any>;

function minuteOf(clock: Raw | undefined): number {
  const value = Number(clock?.value);
  return Number.isFinite(value) ? value / 60 : 0;
}

export function bodyOf(text: string): BodyPart {
  const t = text.toLowerCase();
  if (t.includes('header')) return 'head';
  if (t.includes('footed') || t.includes('foot shot')) return 'foot';
  return 'other';
}

export function situationOf(text: string, type: string): Situation {
  const t = `${text} ${type}`.toLowerCase();
  if (t.includes('penalty') && !t.includes('penalty area')) return 'penalty';
  if (t.includes('direct free kick')) return 'free-kick';
  if (t.includes('fast break')) return 'fast-break';
  if (t.includes('following a corner') || t.includes('from a corner')) return 'corner';
  if (t.includes('set piece') || t.includes('following a set piece') || t.includes('free kick')) return 'set-piece';
  return 'open';
}

function outcomeOf(type: string, text: string): ShotOutcome | null {
  const ty = type.toLowerCase();
  const t = text.toLowerCase();
  if (t.includes('own goal')) return null;
  if (ty.startsWith('goal') || ty.includes('penalty - scored') || t.startsWith('goal!')) return 'goal';
  if (t.includes('hits the') && (t.includes('post') || t.includes('bar'))) return 'woodwork';
  if (ty.includes('blocked') || t.startsWith('attempt blocked')) return 'blocked';
  if (ty.includes('on target') || ty.includes('saved') || t.startsWith('attempt saved')) return 'saved';
  if (ty.includes('off target') || ty.includes('missed') || t.startsWith('attempt missed')) return 'missed';
  return null;
}

/** "Goal! Chelsea 1, Liverpool 0." -> { home: 1, away: 0 }, given the home name first. */
function scoreFrom(text: string): { a: number; b: number } | null {
  const m = /Goal!\s*.+?\s(\d+),\s*.+?\s(\d+)\./.exec(text);
  return m ? { a: Number(m[1]), b: Number(m[2]) } : null;
}

function playerOf(text: string): string {
  // "Attempt saved. Florian Wirtz (Liverpool) left footed shot..."
  const m = /(?:\.\s|^)([^.()]+?)\s\(/.exec(text);
  return m ? m[1].trim() : '';
}

export function parseCentre(payload: Raw, homeName: string, awayName: string): MatchCentre | null {
  const commentary: Raw[] = Array.isArray(payload?.commentary) ? payload.commentary : [];
  const keyEvents: Raw[] = Array.isArray(payload?.keyEvents) ? payload.keyEvents : [];
  const box: Raw[] = Array.isArray(payload?.boxscore?.teams) ? payload.boxscore.teams : [];
  if (!commentary.length && !keyEvents.length && !box.length) return null;

  const sideOf = (name: unknown): Side | undefined => {
    if (typeof name !== 'string') return undefined;
    if (name === homeName) return 'home';
    if (name === awayName) return 'away';
    return undefined;
  };

  const shots: Shot[] = [];
  const corners: MatchCentre['corners'] = [];
  let lastMinute = 0;

  for (const entry of commentary) {
    const play = entry?.play as Raw | undefined;
    const minute = minuteOf(play?.clock ?? entry?.time);
    if (minute > lastMinute) lastMinute = minute;
    if (!play) continue;
    const type: string = play.type?.text ?? '';
    const text: string = entry.text ?? play.text ?? '';
    const side = sideOf(play.team?.displayName);
    if (!side) continue;

    if (type === 'Corner Awarded') {
      corners.push({ minute, side });
      continue;
    }
    const outcome = outcomeOf(type, text);
    const x = Number(play.fieldPositionX);
    const y = Number(play.fieldPositionY);
    if (!outcome || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    shots.push({
      minute,
      clock: play.clock?.displayValue ?? entry.time?.displayValue ?? '',
      side,
      player: playerOf(text),
      x,
      y,
      outcome,
      body: bodyOf(text),
      situation: situationOf(text, type),
      text,
      xg: 0,
    });
  }

  const events: MatchEvent[] = [];
  let score = { home: 0, away: 0 };
  for (const e of keyEvents) {
    const type: string = e?.type?.text ?? '';
    const text: string = e?.text ?? '';
    const minute = minuteOf(e?.clock);
    if (minute > lastMinute) lastMinute = minute;
    const players: string[] = (e?.participants ?? [])
      .map((p: Raw) => p?.athlete?.displayName)
      .filter((n: unknown): n is string => typeof n === 'string');
    const clock = e?.clock?.displayValue ?? '';
    const lower = type.toLowerCase();

    if (e?.scoringPlay || lower.startsWith('goal') || lower.includes('penalty - scored') || lower.includes('own goal')) {
      // The score in the text says who it counted for, own goals included.
      const parsed = scoreFrom(text);
      let side: Side | undefined;
      let next = score;
      if (parsed) {
        next = { home: parsed.a, away: parsed.b };
        side = next.home > score.home ? 'home' : next.away > score.away ? 'away' : undefined;
      } else {
        side = sideOf(e?.team?.displayName);
        if (side) next = { ...score, [side]: score[side] + 1 };
      }
      score = next;
      events.push({
        minute,
        clock,
        kind: text.toLowerCase().includes('own goal') ? 'own-goal' : lower.includes('penalty') || text.toLowerCase().includes('penalty') ? 'penalty-goal' : 'goal',
        side,
        score: { ...score },
        players,
        text,
      });
      continue;
    }
    const kind: EventKind | null = lower.includes('red card')
      ? 'red'
      : lower.includes('yellow')
        ? 'yellow'
        : lower === 'substitution'
          ? 'sub'
          : lower === 'halftime'
            ? 'half-time'
            : lower.startsWith('end regular time') || lower === 'full time'
              ? 'full-time'
              : null;
    if (!kind) continue;
    events.push({ minute, clock, kind, side: sideOf(e?.team?.displayName), players, text });
  }

  const stats: StatLine[] = [];
  const homeBox = box.find((t) => t?.homeAway === 'home') ?? box.find((t) => t?.team?.displayName === homeName);
  const awayBox = box.find((t) => t?.homeAway === 'away') ?? box.find((t) => t?.team?.displayName === awayName);
  if (homeBox && awayBox) {
    const read = (team: Raw, key: string) => {
      const found = (team.statistics ?? []).find((s: Raw) => s?.name === key);
      const value = Number(found?.displayValue ?? found?.value);
      return Number.isFinite(value) ? value : null;
    };
    for (const s of STAT_ORDER) {
      const h = read(homeBox, s.key);
      const a = read(awayBox, s.key);
      if (h === null || a === null) continue;
      stats.push({ key: s.key, label: s.label, home: s.key === 'passPct' && h <= 1 ? h * 100 : h, away: s.key === 'passPct' && a <= 1 ? a * 100 : a, percent: s.percent });
    }
  }

  return { shots, events, corners, stats, lastMinute };
}
