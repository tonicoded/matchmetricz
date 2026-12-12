import { Suspense } from 'react';
import { Card, CardHeader, Crest, Empty, PageHeader, SkeletonRows, pct } from '@/components/ui';
import { KickoffTime, matchHref } from '@/components/MatchCard';
import { ScanButton } from '@/components/ScanButton';
import { IconScan } from '@/components/icons';
import { league as leagueConfig } from '@/lib/config/leagues';
import { minimumFreshness, soft } from '@/lib/providers/http';
import { predictMany, upcomingMatches } from '@/lib/model/engine';
import type { Match, Prediction } from '@/lib/types';

export const revalidate = 600;
export const maxDuration = 60;

export const metadata = {
  title: 'Match Scanner: Run the Prediction Model on Any Fixture',
  description:
    'Pick any upcoming football fixture and watch the model work through it step by step, from attack and defence strengths to every possible scoreline.',
  alternates: { canonical: '/scanner' },
  openGraph: { url: '/scanner' },
};

export default function ScannerPage() {
  // Fetches on this page may be as old as the page itself (lib/providers/http).
  minimumFreshness(revalidate);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Match Scanner"
        subtitle="Pick a fixture and the scanner walks the model's six steps, from fitting attack and defence to simulating every scoreline. It lands on the full breakdown."
      />
      <Suspense fallback={<Fallback />}>
        <Queue />
      </Suspense>
    </div>
  );
}

function Fallback() {
  return (
    <Card>
      <CardHeader title="Ready to scan" />
      <SkeletonRows rows={6} />
    </Card>
  );
}

async function Queue() {
  const matches = await soft(() => upcomingMatches(7), [] as Match[], 'scanner fixtures');
  if (!matches.length) {
    return (
      <Card>
        <Empty
          title="Nothing to scan"
          detail="No fixtures in the next week across the competitions we model."
        />
      </Card>
    );
  }

  // The scan is theatre over work that is already done, so the numbers behind
  // each row are real before anyone presses anything.
  const predictions = await soft(
    () => predictMany(matches.slice(0, 40)),
    new Map<string, Prediction>(),
    'scanner predictions',
  );

  return (
    <Card>
      <CardHeader title="Ready to scan" action="All matches" actionHref="/matches" />
      <ul className="divide-y divide-line">
        {matches.slice(0, 24).map((match) => (
          <Row key={match.id} match={match} prediction={predictions.get(match.id)} />
        ))}
      </ul>
    </Card>
  );
}

/** The whole row is the trigger.
 *
 *  It was a green pill per fixture, which put twenty-four glowing buttons in
 *  one column and turned the one colour that means "the model says so" into
 *  wallpaper. One target, the size of the row, reads better and is easier to
 *  hit. */
function Row({ match, prediction }: { match: Match; prediction?: Prediction }) {
  const config = leagueConfig(match.leagueId);
  const p = prediction?.probabilities;
  const lead = p ? Math.max(p.home, p.draw, p.away) : null;

  return (
    <li>
      <ScanButton
        target={{
          href: matchHref(match),
          leagueName: config?.shortName,
          kickoff: match.kickoff,
          home: { name: match.home.shortName, crest: match.home.crest },
          away: { name: match.away.shortName, crest: match.away.crest },
        }}
        label={`Scan ${match.home.shortName} against ${match.away.shortName}`}
        className="focus-ring group flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-white/[0.03] sm:px-5"
      >
        <span className="flex shrink-0 items-center -space-x-2">
          <Crest src={match.home.crest} alt={match.home.shortName} size={26} />
          <Crest src={match.away.crest} alt={match.away.shortName} size={26} />
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-medium text-chalk">
            {match.home.shortName} v {match.away.shortName}
          </span>
          <span className="block truncate text-[11.5px] text-muted">
            {config?.shortName ?? match.leagueId} · <KickoffTime iso={match.kickoff} withDate />
          </span>
        </span>

        {lead !== null && (
          <span className="stat shrink-0 text-[15px] text-silver tabular-nums">{pct(lead)}</span>
        )}

        <span
          aria-hidden
          className="flex h-[34px] shrink-0 items-center gap-1.5 rounded-full border border-line px-3 text-[12px] font-medium text-muted transition-colors group-hover:border-neon/40 group-hover:bg-neon/[0.08] group-hover:text-neon"
        >
          <IconScan className="h-[15px] w-[15px]" />
          Scan
        </span>
      </ScanButton>
    </li>
  );
}
