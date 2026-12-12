import { Suspense } from 'react';
import { Card, Empty, PageHeader, SkeletonRows, pct } from '@/components/ui';
import { CoachConsole, type CoachFixture } from '@/components/CoachConsole';
import { matchHref } from '@/components/MatchCard';
import { league as leagueConfig } from '@/lib/config/leagues';
import { minimumFreshness, soft } from '@/lib/providers/http';
import { predictMany, upcomingMatches } from '@/lib/model/engine';
import type { Match, Prediction } from '@/lib/types';

export const revalidate = 3600;
export const maxDuration = 60;

export const metadata = {
  title: 'AI Coach: Ask About Any Fixture',
  description:
    'A preview of the MatchMetricz coach: written answers about upcoming fixtures, every figure read from the live model.',
  alternates: { canonical: '/coach' },
  openGraph: { url: '/coach' },
};

export default function CoachPage() {
  // Fetches on this page may be as old as the page itself (lib/providers/http).
  minimumFreshness(revalidate);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="AI Coach"
        subtitle="A preview. The answers are written rather than generated, and every figure in them is read off the model's output for the fixture you pick. Free typing is not wired up yet."
      />
      <Suspense fallback={<Card><SkeletonRows rows={5} /></Card>}>
        <Console />
      </Suspense>
    </div>
  );
}

async function Console() {
  const matches = await soft(() => upcomingMatches(7), [] as Match[], 'coach fixtures');
  if (!matches.length) {
    return (
      <Card>
        <Empty
          title="Nothing to talk about yet"
          detail="No fixtures in the next week across the competitions we model."
        />
      </Card>
    );
  }

  const predictions = await soft(
    () => predictMany(matches.slice(0, 40)),
    new Map<string, Prediction>(),
    'coach predictions',
  );

  const fixtures = matches
    .map((match) => toFixture(match, predictions.get(match.id)))
    .filter((entry): entry is CoachFixture => entry !== null)
    .slice(0, 8);

  if (!fixtures.length) {
    return (
      <Card>
        <Empty title="The model is not answering" detail="No prediction came back for any of the upcoming fixtures." />
      </Card>
    );
  }

  return <CoachConsole fixtures={fixtures} />;
}

/** The side the model leans towards goes first, so the coach's opening answer
 *  never has to explain why the "home" team it just called a favourite is in
 *  fact the underdog. */
function toFixture(match: Match, prediction?: Prediction): CoachFixture | null {
  if (!prediction) return null;
  const p = prediction.probabilities;
  const leadsHome = p.home >= p.away;
  const lead = leadsHome ? match.home : match.away;
  const trail = leadsHome ? match.away : match.home;

  return {
    id: match.id,
    href: matchHref(match),
    leagueName: leagueConfig(match.leagueId)?.shortName,
    home: lead.shortName,
    away: trail.shortName,
    homeCrest: lead.crest,
    awayCrest: trail.crest,
    homePct: pct(leadsHome ? p.home : p.away),
    drawPct: pct(p.draw),
    awayPct: pct(leadsHome ? p.away : p.home),
    score: `${prediction.predictedScore.home}–${prediction.predictedScore.away}`,
    topFactor: prediction.factors.find((factor) => factor.key !== 'base')?.detail,
  };
}
