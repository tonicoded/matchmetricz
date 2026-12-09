import { describe, expect, it } from 'vitest';
import { LEAGUES } from '../lib/config/leagues';
import { history } from '../lib/providers/history';
import { standings } from '../lib/providers/espn';

/** The alias table is the join between our two main sources, and a club that
 *  falls through it is modelled as an average team without anything failing
 *  loudly. This test talks to the live sources on purpose: it is the only way
 *  to catch a club being renamed, promoted or relegated into a new spelling.
 *
 *  Skipped offline. Run it before a deploy: `npm test`. */
const online = process.env.OFFLINE !== '1';

describe.runIf(online)('team identity across sources', () => {
  for (const config of LEAGUES.filter((l) => l.csvDivision)) {
    it(
      `reconciles every ${config.shortName} club`,
      async () => {
        const [results, table] = await Promise.all([history(config.id, 1), standings(config.id)]);
        const fromCsv = new Set(results.flatMap((m) => [m.homeTeam, m.awayTeam]));
        const fromEspn = (table?.groups[0]?.rows ?? []).map((row) => row.team.id);

        // A mid-season table and a mid-season CSV describe the same league, so
        // every club in one must be present in the other.
        expect(fromEspn.length).toBeGreaterThan(0);
        expect(fromCsv.size).toBeGreaterThan(0);

        const unmatched = fromEspn.filter((id) => !fromCsv.has(id));
        expect(unmatched, `unmapped in ${config.shortName}: ${unmatched.join(', ')}`).toEqual([]);
      },
      60_000,
    );
  }
});
