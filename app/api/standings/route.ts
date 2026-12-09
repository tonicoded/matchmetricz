/** League tables. GET /api/standings?league=eredivisie */

import { standings } from '@/lib/providers/espn';
import { soft } from '@/lib/providers/http';
import { leaguesFrom, ok } from '@/lib/api';

export const revalidate = 3_600;
export const maxDuration = 60;

export async function GET(request: Request) {
  const leagues = leaguesFrom(new URL(request.url).searchParams);
  const tables = await Promise.all(leagues.map((id) => soft(() => standings(id), null, `standings ${id}`)));
  return ok({ standings: tables.filter(Boolean) }, 3_600);
}
