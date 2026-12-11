/** Every European club competition result ESPN carries: the Champions League,
 *  Europa League and Conference League, their qualifying rounds included.
 *
 *  These are the only matches in which clubs from different countries meet,
 *  so they are what makes a Dutch side and a Spanish one comparable at all.
 *  The qualifiers matter most: they are where clubs from leagues we do not
 *  model (Gibraltar, Kazakhstan, Bosnia) play, and often the only record of
 *  how strong they are. */

import { fetchJson, memoizeFor, soft } from './http';
import { teamKey } from './names';
import snapshot from '../../data/europe-results.json';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';

/** League phase and knockouts run September to May; qualifiers June to August. */
const MAIN = ['uefa.champions', 'uefa.europa', 'uefa.europa.conf'];
const QUALIFYING = ['uefa.champions_qual', 'uefa.europa_qual', 'uefa.europa.conf_qual'];

export interface CupResult {
  id: string;
  date: string;
  homeTeam: string;
  awayTeam: string;
  homeGoals: number;
  awayGoals: number;
  competition: string;
}

interface RawEvent {
  id?: string;
  date?: string;
  status?: { type?: { completed?: boolean } };
  competitions?: {
    neutralSite?: boolean;
    competitors?: { homeAway?: string; score?: string; team?: { displayName?: string; name?: string } }[];
  }[];
}

function months(from: Date, to: Date, keep: (month: number) => boolean): string[] {
  const out: string[] = [];
  const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
  while (cursor <= to) {
    const m = cursor.getUTCMonth();
    if (keep(m)) out.push(`${cursor.getUTCFullYear()}${String(m + 1).padStart(2, '0')}`);
    cursor.setUTCMonth(m + 1);
  }
  return out;
}

async function month(slug: string, stamp: string, current: boolean): Promise<CupResult[]> {
  // `limit` lifts the default cap of 100 events, which a qualifying month hits.
  const payload = await fetchJson<{ events?: RawEvent[] }>(`${SITE}/${slug}/scoreboard?dates=${stamp}&limit=500`, {
    source: `ESPN ${slug} ${stamp}`,
    revalidate: current ? 3_600 : 7 * 86_400,
    timeoutMs: 15_000,
  });
  return parseScoreboard(payload, slug);
}

/** Finished games from one scoreboard payload. */
export function parseScoreboard(payload: { events?: RawEvent[] }, slug: string): CupResult[] {
  const out: CupResult[] = [];
  for (const event of payload.events ?? []) {
    if (!event.status?.type?.completed || !event.date) continue;
    const comp = event.competitions?.[0];
    const home = comp?.competitors?.find((c) => c.homeAway === 'home');
    const away = comp?.competitors?.find((c) => c.homeAway === 'away');
    const hg = Number(home?.score);
    const ag = Number(away?.score);
    const hn = home?.team?.displayName ?? home?.team?.name;
    const an = away?.team?.displayName ?? away?.team?.name;
    if (!hn || !an || !Number.isFinite(hg) || !Number.isFinite(ag)) continue;
    out.push({
      id: event.id ?? `${slug}:${event.date}:${hn}`,
      date: event.date,
      homeTeam: teamKey(hn),
      awayTeam: teamKey(an),
      homeGoals: hg,
      awayGoals: ag,
      competition: slug,
    });
  }
  return out;
}

/** Finished seasons, stored in the repository: they never change, and
 *  fetching four seasons month by month on a cold start is a hundred-odd
 *  requests that ESPN answers with a 403 when they arrive together. Rebuilt
 *  each summer with `npm run snapshot:europe`. Rows: [date, home, away, hg, ag, competition, id]. */

type Row = [string, string, string, number, number, string, string];
const SNAPSHOT: { until: string; rows: Row[] } = snapshot as { until: string; rows: Row[] };

function fromSnapshot(row: Row): CupResult {
  const [date, homeTeam, awayTeam, homeGoals, awayGoals, competition, id] = row;
  return { id, date, homeTeam, awayTeam, homeGoals, awayGoals, competition };
}

/** Fetches every month from `from` to `to`, a few requests at a time. */
export async function fetchResults(from: Date, to: Date, current = ''): Promise<CupResult[]> {
  const jobs: { slug: string; stamp: string }[] = [
    ...MAIN.flatMap((slug) => months(from, to, (m) => m >= 8 || m <= 4).map((stamp) => ({ slug, stamp }))),
    ...QUALIFYING.flatMap((slug) => months(from, to, (m) => m >= 5 && m <= 7).map((stamp) => ({ slug, stamp }))),
  ];
  const out: CupResult[] = [];
  for (let i = 0; i < jobs.length; i += 4) {
    const batch = await Promise.all(
      jobs.slice(i, i + 4).map((j) => soft(() => month(j.slug, j.stamp, j.stamp === current), [], `europe ${j.slug} ${j.stamp}`)),
    );
    out.push(...batch.flat());
  }
  return out;
}

/** Results from `seasons` seasons back to `asOf`, oldest first: the stored
 *  seasons plus whatever has been played since, fetched live. */
export async function europeanResults(seasons = 3, asOf = new Date()): Promise<CupResult[]> {
  const startYear = asOf.getUTCMonth() >= 5 ? asOf.getUTCFullYear() - seasons + 1 : asOf.getUTCFullYear() - seasons;
  const from = new Date(Date.UTC(startYear, 5, 1));
  const until = new Date(SNAPSHOT.until);
  return memoizeFor(
    `europe:results:${seasons}:${asOf.toISOString().slice(0, 10)}`,
    async () => {
      const stored = SNAPSHOT.rows.map(fromSnapshot);
      const thisMonth = `${asOf.getUTCFullYear()}${String(asOf.getUTCMonth() + 1).padStart(2, '0')}`;
      const live = asOf > until ? await fetchResults(until > from ? until : from, asOf, thisMonth) : [];
      const seen = new Set<string>();
      const start = from.toISOString();
      const end = asOf.toISOString();
      return [...stored, ...live]
        .filter((r) => r.date >= start && r.date <= end && (seen.has(r.id) ? false : (seen.add(r.id), true)))
        .sort((a, b) => a.date.localeCompare(b.date));
    },
    (rows) => (rows.length > 500 ? 6 * 3_600 : 120),
  );
}
