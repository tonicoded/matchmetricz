/** How much does a red card actually cost, in our own data?
 *  The CSVs say a card happened but not when, so this is the whole-match
 *  effect — a lower bound on the in-play effect, and the only number here
 *  that is ours rather than borrowed from a paper. */
import { LEAGUES } from '../lib/config/leagues';
import { history } from '../lib/providers/history';

async function main() {
  let n = 0;
  const clean = { scored: 0, conceded: 0, n: 0 };
  const sentOff = { scored: 0, conceded: 0, n: 0 };

  for (const config of LEAGUES.filter((l) => l.csvDivision)) {
    for (const m of await history(config.id, 4)) {
      if (m.homeRed === undefined || m.awayRed === undefined) continue;
      n += 1;
      // Each side contributes one observation, from its own point of view.
      for (const side of [
        { red: m.homeRed, oppRed: m.awayRed, scored: m.homeGoals, conceded: m.awayGoals },
        { red: m.awayRed, oppRed: m.homeRed, scored: m.awayGoals, conceded: m.homeGoals },
      ]) {
        if (side.oppRed > 0) continue; // isolate one-sided dismissals
        const bucket = side.red > 0 ? sentOff : clean;
        bucket.scored += side.scored;
        bucket.conceded += side.conceded;
        bucket.n += 1;
      }
    }
  }

  const rate = (b: typeof clean) => ({
    scored: b.scored / b.n,
    conceded: b.conceded / b.n,
  });
  const a = rate(clean);
  const b = rate(sentOff);
  console.log(`matches: ${n}`);
  console.log(`eleven men  (n=${clean.n})   scored ${a.scored.toFixed(3)}  conceded ${a.conceded.toFixed(3)}`);
  console.log(`sent off    (n=${sentOff.n})   scored ${b.scored.toFixed(3)}  conceded ${b.conceded.toFixed(3)}`);
  console.log(`\nwhole-match multipliers for the side reduced to ten:`);
  console.log(`  own scoring   x${(b.scored / a.scored).toFixed(3)}`);
  console.log(`  goals against x${(b.conceded / a.conceded).toFixed(3)}`);
}
main();
