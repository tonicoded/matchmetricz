/** Combining outcomes inside one match.
 *
 *  "Home win and over 2.5" is not the product of the two chances: the two
 *  are correlated, because a home win already means at least one goal. The
 *  score distribution knows the correlation exactly, so a combination is just
 *  the total chance of every scoreline that satisfies all of its parts.
 *
 *  Pure and dependency-free so it runs in the browser as the reader clicks. */

export type Side = 'home' | 'away';

export type Selection =
  | { kind: 'result'; pick: 'home' | 'draw' | 'away' }
  | { kind: 'double'; pick: '1X' | '12' | 'X2' }
  | { kind: 'total'; line: number; side: 'over' | 'under' }
  | { kind: 'btts'; yes: boolean }
  | { kind: 'teamTotal'; team: Side; line: number; side: 'over' | 'under' }
  | { kind: 'cleanSheet'; team: Side }
  | { kind: 'margin'; team: Side; atLeast: number }
  | { kind: 'score'; home: number; away: number };

/** Does the scoreline h-a satisfy the selection? */
export function satisfies(sel: Selection, h: number, a: number): boolean {
  switch (sel.kind) {
    case 'result':
      return sel.pick === 'home' ? h > a : sel.pick === 'away' ? a > h : h === a;
    case 'double':
      return sel.pick === '1X' ? h >= a : sel.pick === 'X2' ? a >= h : h !== a;
    case 'total':
      return sel.side === 'over' ? h + a > sel.line : h + a < sel.line;
    case 'btts':
      return sel.yes ? h > 0 && a > 0 : h === 0 || a === 0;
    case 'teamTotal': {
      const goals = sel.team === 'home' ? h : a;
      return sel.side === 'over' ? goals > sel.line : goals < sel.line;
    }
    case 'cleanSheet':
      return sel.team === 'home' ? a === 0 : h === 0;
    case 'margin':
      return (sel.team === 'home' ? h - a : a - h) >= sel.atLeast;
    case 'score':
      return h === sel.home && a === sel.away;
  }
}

/** Chance that every selection lands at once. */
export function comboProbability(grid: number[][], selections: Selection[]): number {
  let total = 0;
  for (let h = 0; h < grid.length; h += 1) {
    for (let a = 0; a < grid[h].length; a += 1) {
      if (selections.every((s) => satisfies(s, h, a))) total += grid[h][a];
    }
  }
  return total;
}

/** Product of the parts taken one at a time: what you would get by wrongly
 *  treating them as independent. Shown beside the real number so the reader
 *  can see what the correlation is worth. */
export function naiveProbability(grid: number[][], selections: Selection[]): number {
  return selections.reduce((p, s) => p * comboProbability(grid, [s]), 1);
}

/** Rescales the raw score grid so its home/draw/away totals equal the
 *  published probabilities.
 *
 *  The grid comes from the goals model alone; the published 1X2 also carries
 *  the market. Scaling within each region keeps the shape of the scorelines
 *  (which 2-goal wins are likelier than which) while making every number the
 *  builder shows agree with the headline numbers on the page. */
export function alignGrid(grid: number[][], target: { home: number; draw: number; away: number }): number[][] {
  let home = 0;
  let draw = 0;
  let away = 0;
  for (let h = 0; h < grid.length; h += 1) {
    for (let a = 0; a < grid[h].length; a += 1) {
      if (h > a) home += grid[h][a];
      else if (h === a) draw += grid[h][a];
      else away += grid[h][a];
    }
  }
  const scale = {
    home: home > 0 ? target.home / home : 0,
    draw: draw > 0 ? target.draw / draw : 0,
    away: away > 0 ? target.away / away : 0,
  };
  const out = grid.map((row, h) =>
    row.map((p, a) => p * (h > a ? scale.home : h === a ? scale.draw : scale.away)),
  );
  const sum = out.reduce((s, row) => s + row.reduce((x, y) => x + y, 0), 0);
  return sum > 0 ? out.map((row) => row.map((p) => p / sum)) : out;
}

export function fairOdds(probability: number): number | null {
  return probability > 1e-6 ? 1 / probability : null;
}

export function describe(sel: Selection, names: { home: string; away: string }): string {
  const team = (side: Side) => (side === 'home' ? names.home : names.away);
  switch (sel.kind) {
    case 'result':
      return sel.pick === 'draw' ? 'Draw' : `${team(sel.pick)} win`;
    case 'double':
      return sel.pick === '1X'
        ? `${names.home} or draw`
        : sel.pick === 'X2'
          ? `${names.away} or draw`
          : 'Either side wins (no draw)';
    case 'total':
      return `${sel.side === 'over' ? 'Over' : 'Under'} ${sel.line} goals`;
    case 'btts':
      return sel.yes ? 'Both teams score' : 'At least one side fails to score';
    case 'teamTotal':
      return `${team(sel.team)} ${sel.side === 'over' ? 'over' : 'under'} ${sel.line} goals`;
    case 'cleanSheet':
      return `${team(sel.team)} keep a clean sheet`;
    case 'margin':
      return `${team(sel.team)} win by ${sel.atLeast}+`;
    case 'score':
      return `Exact score ${sel.home}-${sel.away}`;
  }
}

/** A stable key per selection, and the group it belongs to. Two selections in
 *  the same group replace each other rather than stack. */
export function selectionKey(sel: Selection): { key: string; group: string } {
  switch (sel.kind) {
    case 'result':
      return { key: `result:${sel.pick}`, group: 'result' };
    case 'double':
      return { key: `double:${sel.pick}`, group: 'result' };
    case 'total':
      return { key: `total:${sel.side}:${sel.line}`, group: 'total' };
    case 'btts':
      return { key: `btts:${sel.yes}`, group: 'btts' };
    case 'teamTotal':
      return { key: `team:${sel.team}:${sel.side}:${sel.line}`, group: `team:${sel.team}` };
    case 'cleanSheet':
      return { key: `cs:${sel.team}`, group: `cs:${sel.team}` };
    case 'margin':
      return { key: `margin:${sel.team}:${sel.atLeast}`, group: 'margin' };
    case 'score':
      return { key: `score:${sel.home}-${sel.away}`, group: 'score' };
  }
}
