import { LEAGUES } from '@/lib/config/leagues';
import { ok } from '@/lib/api';

export const revalidate = 86_400;

export async function GET() {
  return ok(
    {
      leagues: LEAGUES.map(({ id, name, shortName, country, accent, teams }) => ({
        id,
        name,
        shortName,
        country,
        accent,
        teams,
      })),
    },
    86_400,
  );
}
