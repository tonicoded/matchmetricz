import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Card, Empty } from '@/components/ui';
import { RaceSummary, type TeamLookup } from '@/components/season/TitleRace';
import { JsonLd } from '@/components/JsonLd';
import { LEAGUES } from '@/lib/config/leagues';
import { minimumFreshness, soft } from '@/lib/providers/http';
import { leagueBadge, standings } from '@/lib/providers/espn';
import { seasonSimulation } from '@/lib/model/season';
import { breadcrumbLd, leaguePath } from '@/lib/seo';

export const revalidate = 21600;
export const maxDuration = 60;

export const metadata: Metadata = {
  title: 'Title Race & Relegation Odds: 10,000 Simulated Seasons',
  description:
    'Who will win the Premier League, LaLiga, Serie A, Bundesliga, Ligue 1 and Eredivisie? Title, top-four and relegation chances for every club, from 10,000 simulations of the rest of the season.',
  alternates: { canonical: '/title-race' },
  openGraph: { url: '/title-race' },
};

const DOMESTIC = LEAGUES.filter((l) => l.csvDivision && l.zones);

export default function TitleRacePage() {
  // Fetches on this page may be as old as the page itself (lib/providers/http).
  minimumFreshness(revalidate);
  return (
    <div className="flex flex-col gap-6">
      <JsonLd
        nodes={[
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Title race', path: '/title-race' },
          ]),
        ]}
      />
      <header className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#0c110e] px-5 py-8 sm:px-8 sm:py-10">
        <span aria-hidden className="pointer-events-none absolute -left-20 -top-24 h-80 w-80 rounded-full bg-neon/[0.10] blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-[#7D72EA]/[0.12] blur-3xl" />
        <p className="section-kicker relative">
          <b>Season simulator</b>
          <span aria-hidden className="h-px w-6 bg-white/20" />
          {DOMESTIC.length} leagues
        </p>
        <h1 className="display relative mt-2.5 text-[34px] text-chalk sm:text-[52px]">
          Every title race,
          <br className="hidden sm:block" /> <span className="neon-text">played out 10,000 times</span>
        </h1>
        <p className="relative mt-4 max-w-[68ch] text-[14px] leading-relaxed text-silver">
          The model plays every remaining league fixture ten thousand times, drawing each scoreline from its own
          prediction for that match, and counts where every club finishes. The result is a chance of the title, of a
          top-four place and of the drop for every side, updated as results come in.
        </p>
      </header>

      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {DOMESTIC.map((l) => (
              <div key={l.id} className="skeleton h-[300px] rounded-[24px]" />
            ))}
          </div>
        }
      >
        <Races />
      </Suspense>
    </div>
  );
}

async function Races() {
  const loaded = await Promise.all(
    DOMESTIC.map(async (config) => {
      const [sim, table, badge] = await Promise.all([
        soft(() => seasonSimulation(config.id), null, `sim ${config.id}`),
        soft(() => standings(config.id), null, `standings ${config.id}`),
        soft(() => leagueBadge(config.id), undefined, `badge ${config.id}`),
      ]);
      const teams: TeamLookup = new Map((table?.groups.flatMap((g) => g.rows) ?? []).map((r) => [r.team.id, r.team]));
      return { config, sim, teams, badge };
    }),
  );
  const ready = loaded.filter((l) => l.sim);
  if (!ready.length) {
    return (
      <Card>
        <Empty title="The simulations are not available right now" detail="The results source did not answer. Try again in a minute." />
      </Card>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {ready.map(({ config, sim, teams, badge }) => (
        <RaceSummary
          key={config.id}
          sim={sim!}
          teams={teams}
          href={`${leaguePath(config.id)}#title-race`}
          name={config.name}
          accent={config.accent}
          badge={badge}
        />
      ))}
    </div>
  );
}
