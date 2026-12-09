import { describe, expect, it } from 'vitest';
import { kitsFor, place, slotOf, surname } from '../lib/pitch';
import type { LineupPlayer, TeamLineup } from '../lib/types';

/** A real Real Betis 4-2-3-1, position codes exactly as the source gives them. */
const BETIS: [string, string][] = [
  ['G', 'Álvaro Valles'],
  ['CD-L', 'Natan'],
  ['CD-R', 'Diego Llorente'],
  ['LB', 'Fran García'],
  ['RB', 'Aitor Ruibal'],
  ['LM', 'Dani Ceballos'],
  ['RM', 'Facundo Bernal'],
  ['AM', 'Isco'],
  ['AM-L', 'Abde Ezzalzouli'],
  ['AM-R', 'Antony'],
  ['F', 'Troy Parrott'],
];

function lineup(codes: [string, string][]): TeamLineup {
  const starters: LineupPlayer[] = codes.map(([position, name], i) => ({
    name,
    position,
    jersey: String(i + 1),
    starter: true,
  }));
  return { teamId: 'x', starters, bench: [] };
}

describe('position decoding', () => {
  it('reads a band and a lane out of the abbreviation', () => {
    expect(slotOf({ name: 'a', position: 'G', starter: true }, 0).depth).toBe(0);
    expect(slotOf({ name: 'a', position: 'CD-L', starter: true }, 0).depth).toBe(1);
    expect(slotOf({ name: 'a', position: 'DM', starter: true }, 0).depth).toBe(2);
    expect(slotOf({ name: 'a', position: 'CM', starter: true }, 0).depth).toBe(3);
    expect(slotOf({ name: 'a', position: 'AM', starter: true }, 0).depth).toBe(4);
    expect(slotOf({ name: 'a', position: 'ST', starter: true }, 0).depth).toBe(5);
  });

  it('puts a left-back left of a right-back', () => {
    const left = slotOf({ name: 'l', position: 'LB', starter: true }, 0);
    const right = slotOf({ name: 'r', position: 'RB', starter: true }, 1);
    expect(left.lane).toBeLessThan(right.lane);
  });

  it('orders the two centre-halves by their suffix, not by listing order', () => {
    const listedRightFirst = [
      slotOf({ name: 'r', position: 'CD-R', starter: true }, 0),
      slotOf({ name: 'l', position: 'CD-L', starter: true }, 1),
    ].sort((a, b) => a.lane - b.lane);
    expect(listedRightFirst[0].player.name).toBe('l');
  });

  it('drops an unknown code into midfield rather than guessing', () => {
    expect(slotOf({ name: 'a', position: 'ZZ', starter: true }, 0).depth).toBe(3);
    expect(slotOf({ name: 'a', starter: true }, 0).depth).toBe(3);
  });
});

describe('laying out a side', () => {
  it('places every starter once', () => {
    expect(place(lineup(BETIS), 'home')).toHaveLength(11);
  });

  it('keeps each side inside its own half', () => {
    for (const p of place(lineup(BETIS), 'home')) expect(p.y).toBeGreaterThan(0.5);
    for (const p of place(lineup(BETIS), 'away')) expect(p.y).toBeLessThan(0.5);
  });

  it('leaves a gap between the two front lines', () => {
    const homeFront = Math.min(...place(lineup(BETIS), 'home').map((p) => p.y));
    const awayFront = Math.max(...place(lineup(BETIS), 'away').map((p) => p.y));
    expect(homeFront - awayFront).toBeGreaterThan(0.08);
  });

  it('puts the keeper deepest and the striker highest', () => {
    const placed = place(lineup(BETIS), 'home');
    const keeper = placed.find((p) => p.player.name === 'Álvaro Valles')!;
    const striker = placed.find((p) => p.player.name === 'Troy Parrott')!;
    expect(keeper.y).toBeGreaterThan(striker.y);
    expect(keeper.y).toBe(Math.max(...placed.map((p) => p.y)));
    expect(striker.y).toBe(Math.min(...placed.map((p) => p.y)));
  });

  it('mirrors the away side, so its right flank faces the viewer\'s left', () => {
    const home = place(lineup(BETIS), 'home').find((p) => p.player.position === 'RB')!;
    const away = place(lineup(BETIS), 'away').find((p) => p.player.position === 'RB')!;
    expect(home.x).toBeGreaterThan(0.5);
    expect(away.x).toBeLessThan(0.5);
    expect(home.x + away.x).toBeCloseTo(1, 6);
  });

  it('spreads a back four evenly and keeps everyone on the pitch', () => {
    const back = place(lineup(BETIS), 'home')
      .filter((p) => p.depth === 1)
      .sort((a, b) => a.x - b.x);
    expect(back).toHaveLength(4);
    for (const p of back) {
      expect(p.x).toBeGreaterThan(0.03);
      expect(p.x).toBeLessThan(0.97);
    }
    const gaps = back.slice(1).map((p, i) => p.x - back[i].x);
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0], 6);
  });

  it('leaves room under the deepest shirt for its name', () => {
    // A name sits below every token; on the goal line the bottom keeper's
    // would be cropped by the edge of the pitch.
    const deepest = Math.max(...place(lineup(BETIS), 'home').map((p) => p.y));
    expect(deepest).toBeLessThan(0.955);
  });

  it('keeps a holding pair narrower than a back four', () => {
    const placed = place(lineup(BETIS), 'home');
    const width = (depth: number) => {
      const row = placed.filter((p) => p.depth === depth).map((p) => p.x);
      return Math.max(...row) - Math.min(...row);
    };
    expect(width(3)).toBeLessThan(width(1));
  });

  it('does not collapse a 4-2-3-1 into a flat midfield', () => {
    const rows = new Set(place(lineup(BETIS), 'home').map((p) => p.y));
    // Keeper, back four, the two in front of it, the three, the one.
    expect(rows.size).toBe(5);
  });

  it('survives a side with only one outfield band listed', () => {
    const odd = lineup([['G', 'keeper'], ['M', 'a'], ['M', 'b']]);
    const placed = place(odd, 'home');
    expect(placed).toHaveLength(3);
    for (const p of placed) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
  });
});

describe('surnames', () => {
  it('takes the last word', () => {
    expect(surname('Diego Llorente')).toBe('Llorente');
    expect(surname('Nico Paz')).toBe('Paz');
  });

  it('keeps a particle attached', () => {
    expect(surname('Lucas Da Cunha')).toBe('Da Cunha');
    expect(surname('Virgil van Dijk')).toBe('van Dijk');
  });

  it('leaves a single name alone', () => {
    expect(surname('Natan')).toBe('Natan');
    expect(surname('Antony')).toBe('Antony');
  });
});

describe('kits', () => {
  const team = (color?: string, altColor?: string) => ({
    id: 't',
    name: 'T',
    shortName: 'T',
    color,
    altColor,
  });

  it('uses each club\'s own colour when they are distinguishable', () => {
    const kits = kitsFor(team('#288a00'), team('#4169e1'));
    expect(kits.home.fill).toBe('#288a00');
    expect(kits.away.fill).toBe('#4169e1');
  });

  it('switches the away side off a clashing colour', () => {
    const kits = kitsFor(team('#c8102e'), team('#cc1030', '#ffffff'));
    expect(kits.away.fill).toBe('#ffffff');
  });

  it('falls back to light or dark when the alternate clashes too', () => {
    const kits = kitsFor(team('#c8102e'), team('#cc1030', '#c91130'));
    expect(kits.away.fill).toBe('#e9ece9');
  });

  it('writes dark text on a bright shirt and light text on a dark one', () => {
    expect(kitsFor(team('#ffffff'), team('#111111')).home.ink).toBe('#07120a');
    expect(kitsFor(team('#ffffff'), team('#111111')).away.ink).toBe('#ffffff');
  });
});
