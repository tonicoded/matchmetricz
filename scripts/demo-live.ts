/** Walks a real fixture through a match, so the in-play numbers can be read
 *  rather than taken on trust. */
import { contextFor, predictFrom, withLiveState } from '../lib/model/engine';
import { scoreboardRange } from '../lib/providers/espn';
import type { Match } from '../lib/types';

async function main() {
  const from = new Date();
  const to = new Date(Date.now() + 5 * 86_400_000);
  const fixtures = await scoreboardRange('premier-league', from, to);
  const match = fixtures[0];
  if (!match) return console.log('no fixture to demo');

  const context = await contextFor('premier-league');
  const base = predictFrom(context, {
    leagueId: 'premier-league',
    matchId: match.id,
    kickoff: new Date(match.kickoff),
    homeId: match.home.id,
    awayId: match.away.id,
  });

  console.log(`${match.home.shortName} v ${match.away.shortName}`);
  console.log(
    `pre-match: ${(base.probabilities.home * 100).toFixed(1)} / ${(base.probabilities.draw * 100).toFixed(1)} / ${(base.probabilities.away * 100).toFixed(1)}` +
      `   xG ${base.expectedGoals.home.toFixed(2)}-${base.expectedGoals.away.toFixed(2)}\n`,
  );

  const states: [string, Partial<Match>][] = [
    ["15', 0-0", { minute: 15, score: { home: 0, away: 0 } }],
    ["15', 1-0", { minute: 15, score: { home: 1, away: 0 } }],
    ["45', 0-1", { minute: 45, score: { home: 0, away: 1 } }],
    ["70', 1-1", { minute: 70, score: { home: 1, away: 1 } }],
    ["70', 1-1, home red", { minute: 70, score: { home: 1, away: 1 }, redCards: { home: 1, away: 0 } }],
    ["85', 2-1", { minute: 85, score: { home: 2, away: 1 } }],
    ["90', 2-1", { minute: 90, score: { home: 2, away: 1 } }],
  ];

  console.log('state                   home    draw    away   left  exp. final');
  for (const [label, patch] of states) {
    const live = withLiveState(base, { ...match, state: 'live', ...patch } as Match).live!;
    console.log(
      `${label.padEnd(22)} ${(live.probabilities.home * 100).toFixed(1).padStart(5)}% ` +
        `${(live.probabilities.draw * 100).toFixed(1).padStart(6)}% ` +
        `${(live.probabilities.away * 100).toFixed(1).padStart(6)}% ` +
        `${String(live.minutesLeft).padStart(5)}  ` +
        `${live.expectedFinal.home.toFixed(2)}-${live.expectedFinal.away.toFixed(2)}`,
    );
  }
}
main();
