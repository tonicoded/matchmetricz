/** Turning a team sheet into coordinates.
 *
 *  Pure arithmetic, kept out of the component so it can be tested directly:
 *  what a position code means, where a row sits, and which colour a side is
 *  wearing. Nothing here invents a position — a code we do not recognise puts
 *  the player in midfield, which is wrong about the band but never wrong about
 *  the player.
 */

import type { LineupPlayer, Team, TeamLineup } from './types';

/* ------------------------------------------------------------------ placing */

/** Depth bands, back to front. Holding and attacking midfield are separate
 *  bands on purpose: collapse them and a 4-2-3-1 draws as a 4-5-1. */
const DEPTH: { test: RegExp; depth: number }[] = [
  { test: /^(G|GK)$/, depth: 0 },
  { test: /^(SW|CB|CD|D|DF|LB|RB|LWB|RWB|WB)$/, depth: 1 },
  { test: /^(DM|CDM)$/, depth: 2 },
  { test: /^(M|CM|MF|LM|RM)$/, depth: 3 },
  { test: /^(AM|CAM|W|LW|RW)$/, depth: 4 },
  { test: /^(F|FW|CF|ST|S|SS)$/, depth: 5 },
];

/** Side-of-the-pitch hints carried by the abbreviation itself. */
const WIDE_LEFT = /^(LB|LWB|LM|LW|LF)$/;
const WIDE_RIGHT = /^(RB|RWB|RM|RW|RF)$/;

export interface Slot {
  player: LineupPlayer;
  depth: number;
  /** Sort key within a row: lane first, then the order the source listed. */
  lane: number;
}

/** Reads "CD-L" or "RWB" into a band and a left-to-right preference. */
export function slotOf(player: LineupPlayer, order: number): Slot {
  const raw = (player.position ?? '').toUpperCase().trim();
  const [base, suffix] = raw.split('-');

  const band = DEPTH.find((d) => d.test.test(base));
  const depth = band?.depth ?? 3;

  let lane = 0;
  if (WIDE_LEFT.test(base)) lane = -2;
  else if (WIDE_RIGHT.test(base)) lane = 2;
  if (suffix === 'L') lane -= 1;
  else if (suffix === 'R') lane += 1;

  // Ties break on source order, so two centre-backs keep a stable left and
  // right rather than swapping between renders.
  return { player, depth, lane: lane * 100 + order };
}

export interface Placed extends Slot {
  /** Fractions of the pitch box: 0..1 from the left and from the top. */
  x: number;
  y: number;
}

/** How far into its own half a side's front line may come. Short of the
 *  halfway line, so the two attacks do not land on top of each other. */
const HALF = 0.455;

/** Where the goalkeeper stands, as a fraction of his own half.
 *
 *  Off the goal line rather than on it: a name sits under every shirt, and on
 *  the line the bottom side's keeper would have his name cropped by the edge
 *  of the pitch. */
const KEEPER = 0.1;

/** How much of the available width a row of `n` players spreads across.
 *
 *  A back four uses all of it. A holding pair does not — two players pushed to
 *  the touchlines read as wing-backs, which is a different side to the one
 *  that was actually named. */
function spreadOf(n: number): number {
  return Math.min(1, 0.45 + 0.14 * n);
}

/** Lays one side out inside its own half.
 *
 *  Rows are spread by rank, not by band number: a 4-4-2 leaves bands 2 and 4
 *  empty, and honouring those gaps literally would push the strike pair into
 *  the centre circle while the back four sat on the goal line. */
export function place(lineup: TeamLineup, side: 'home' | 'away'): Placed[] {
  const slots = lineup.starters.map(slotOf);

  const byDepth = new Map<number, Slot[]>();
  for (const slot of slots) {
    const row = byDepth.get(slot.depth) ?? [];
    row.push(slot);
    byDepth.set(slot.depth, row);
  }

  const depths = [...byDepth.keys()].sort((a, b) => a - b);
  const outfield = depths.filter((d) => d > 0);

  const placed: Placed[] = [];
  for (const depth of depths) {
    const row = (byDepth.get(depth) ?? []).sort((a, b) => a.lane - b.lane);

    // `u` runs from 0 at a side's own goal line to 1 at the halfway line.
    let u: number;
    if (depth === 0) u = KEEPER;
    else if (outfield.length === 1) u = 0.6;
    else u = 0.26 + 0.7 * (outfield.indexOf(depth) / (outfield.length - 1));

    // 0.80, not the full width: a name sits under each shirt and the widest
    // players would have theirs clipped by the touchline on a phone.
    const width = 0.8 * spreadOf(row.length);
    row.forEach((slot, index) => {
      const x = 0.5 + ((index + 0.5) / row.length - 0.5) * width;
      placed.push({
        ...slot,
        y: side === 'home' ? 1 - u * HALF : u * HALF,
        // The away side attacks towards the viewer, so its right flank falls
        // on the viewer's left — the mirroring a television graphic uses.
        x: side === 'home' ? x : 1 - x,
      });
    });
  }
  return placed;
}

/* -------------------------------------------------------------------- names */

/** Dutch, Spanish, Portuguese, Italian and German particles belong to the
 *  surname: "Da Cunha", not "Cunha". */
const PARTICLE = /^(van|von|de|den|der|del|della|di|da|dos|das|do|el|al|le|la|ten|ter|op)$/i;

/** The name as a crowd would shout it: enough to recognise, short enough to
 *  sit under a shirt on a phone. */
export function surname(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name.trim();
  const last = parts[parts.length - 1];
  const before = parts[parts.length - 2];
  return PARTICLE.test(before) ? `${before} ${last}` : last;
}

/* ------------------------------------------------------------------ colours */

export interface Kit {
  fill: string;
  ink: string;
  ring: string;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const channel = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** Straight-line distance in RGB. Crude next to a perceptual metric, but the
 *  only question being asked is "would a viewer confuse these two shirts", and
 *  for that it is enough. */
function distance(a: string, b: string): number {
  const toRgb = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [r1, g1, b1] = toRgb(a);
  const [r2, g2, b2] = toRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function kitOf(hex: string): Kit {
  const bright = luminance(hex) > 0.38;
  return {
    fill: hex,
    ink: bright ? '#07120a' : '#ffffff',
    // A near-black kit needs an edge or it reads as a hole in the grass.
    ring: bright ? 'rgba(0,0,0,0.30)' : 'rgba(255,255,255,0.45)',
  };
}

/** Two sides in the same colour is a real fixture problem — it is why change
 *  kits exist — so the visiting side switches to its alternate when the two
 *  are close enough to confuse, and to plain light or dark if that clashes
 *  too. */
export function kitsFor(home: Team, away: Team): { home: Kit; away: Kit } {
  const homeHex = home.color ?? '#2b322d';
  let awayHex = away.color ?? '#9aa39d';
  if (distance(homeHex, awayHex) < 110) {
    const alt = away.altColor;
    if (alt && distance(homeHex, alt) >= 110) awayHex = alt;
    else awayHex = luminance(homeHex) > 0.4 ? '#161a17' : '#e9ece9';
  }
  return { home: kitOf(homeHex), away: kitOf(awayHex) };
}
