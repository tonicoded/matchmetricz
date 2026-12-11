import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Match, Prediction } from '@/lib/types';
import { Crest, shownProbabilities } from './ui';
import { ProbabilityStrip, ConfidenceGauge } from './analysis/parts';
import { alpha, teamTones } from './analysis/tone';
import { tierOf, verdictHeadline } from '@/lib/explain';
import { KickoffTime, matchHref } from './MatchCard';
import { ScanButton } from './ScanButton';
import { IconArrow, IconBolt, IconScan, IconTarget } from './icons';

/* ------------------------------------------------------------------- hero */

/** The banner.
 *
 *  One photograph, bled off the right edge and faded into the page so the
 *  headline never sits on top of detail. The picture is 105 kB of WebP and is
 *  the only decorative image in the app. */
export function HeroBanner({ stats }: { stats?: ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#0b100d]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/stadium.webp"
        alt=""
        aria-hidden
        fetchPriority="high"
        className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-full object-cover object-[72%_center] opacity-[0.85] sm:w-[70%]"
      />
      {/* Two washes: a hard fade from the left so type always lands on
          near-black, and a short one from the bottom for the stats row. */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background:
            'linear-gradient(90deg, #0b100d 0%, rgba(11,16,13,0.97) 30%, rgba(11,16,13,0.7) 50%, rgba(11,16,13,0.1) 75%, transparent 100%)',
        }}
      />
      <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-[#0b100d] to-transparent" />
      <span
        aria-hidden
        className="absolute -left-32 -top-32 -z-10 h-96 w-96 animate-glow-drift rounded-full blur-3xl"
        style={{ background: 'radial-gradient(closest-side, rgba(28,223,51,0.18), transparent)' }}
      />

      <div className="relative px-5 pb-6 pt-8 sm:px-10 sm:pb-8 sm:pt-14 lg:pt-16">
        <p className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11.5px] font-semibold text-silver">
          <span className="h-1.5 w-1.5 rounded-full bg-neon shadow-[0_0_10px_rgba(28,223,51,0.9)]" />
          MatchMetricz · Football intelligence
        </p>
        <h1 className="display mt-5 text-[clamp(2.6rem,11vw,3.6rem)] text-chalk sm:text-[72px] lg:text-[88px]">
          <span className="sr-only">MatchMetricz football predictions: </span>
          Know who wins.
          <br />
          <span className="neon-text">And why.</span>
        </h1>
        <p className="mt-4 max-w-[46ch] text-[14px] leading-relaxed text-silver sm:text-[16px]">
          Win chances, likeliest scores and a plain-English breakdown of every input, for every fixture
          in Europe&rsquo;s biggest competitions.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link href="/scanner" className="btn btn-glow group !rounded-full !py-3 !pl-5 !pr-2.5 !text-[14px]">
            Start Match Scanner
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#04120a]/15">
              <IconArrow className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
          <Link href="/predictions" className="btn btn-ghost glass !rounded-full !py-3 !text-[14px]">
            All predictions
          </Link>
        </div>

        {stats && <div className="mt-9 sm:mt-12">{stats}</div>}
      </div>
    </section>
  );
}

/** The numbers under the hero, all counted live. */
export function HeroStatRow({ items }: { items: { value: string; label: string; live?: boolean }[] }) {
  return (
    <dl className="grid max-w-[720px] grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="glass rounded-[16px] px-4 py-3">
          <dt className="sr-only">{item.label}</dt>
          <dd className="stat flex items-center gap-2 text-[24px] text-chalk sm:text-[28px]">
            {item.live && <span className="h-2 w-2 animate-pulse-live rounded-full bg-live" />}
            {item.value}
          </dd>
          <dd className="mt-1 text-[11.5px] text-muted">{item.label}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ------------------------------------------------------- match prediction */

export function FeaturedPrediction({
  match,
  prediction,
}: {
  match: Match;
  prediction: Prediction;
}) {
  const p = shownProbabilities(prediction);
  const tones = teamTones(match.home, match.away);
  const names = { home: match.home.shortName, away: match.away.shortName };
  const tier = tierOf(p);

  return (
    <section className="card relative flex flex-col overflow-hidden p-4 sm:p-6">
      <span
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full blur-3xl"
        style={{ background: `radial-gradient(closest-side, ${alpha(tones.home, 0.22)}, transparent)` }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full blur-3xl"
        style={{ background: `radial-gradient(closest-side, ${alpha(tones.away, 0.2)}, transparent)` }}
      />
      <header className="relative flex items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <IconTarget className="h-[17px] w-[17px] text-neon" />
          <span className="text-[13.5px] font-semibold text-chalk">Match of the moment</span>
        </span>
        <Link
          href={matchHref(match)}
          className="focus-ring group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line-strong px-3.5 py-1.5 text-[12px] font-medium text-silver transition-colors hover:border-chalk/40 hover:text-chalk"
        >
          Full analysis
          <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </header>

      <div className="relative mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Team team={match.home} />
        <div className="shrink-0 px-1 text-center">
          <p className="display text-[28px] text-white/40">VS</p>
          <p className="mt-1 text-[11px] text-faint">
            <KickoffTime iso={match.kickoff} withDate />
          </p>
        </div>
        <Team team={match.away} />
      </div>

      <div className="relative mt-6">
        <ProbabilityStrip probabilities={p} tones={tones} names={names} size="md" />
      </div>

      <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-white/[0.07] bg-black/25 px-4 py-3">
        <div className="flex items-center gap-3">
          <ConfidenceGauge level={tier.level} size="sm" />
          <p className="text-[13px] text-silver">
            <span className="font-semibold text-chalk">{verdictHeadline(p, names)}</span>
            <span className="text-muted"> · {tier.label}</span>
          </p>
        </div>
        <p className="text-[12px] text-muted">
          Likeliest score{' '}
          <span className="stat ml-1 rounded-[7px] bg-white/[0.07] px-2 py-1 text-[13px] text-chalk">
            {prediction.predictedScore.home}&ndash;{prediction.predictedScore.away}
          </span>
        </p>
      </div>

      <ScanButton
        label={`Scan ${match.home.name} against ${match.away.name}`}
        target={{
          href: matchHref(match),
          leagueName: match.leagueId,
          home: { name: match.home.shortName, crest: match.home.crest },
          away: { name: match.away.shortName, crest: match.away.crest },
        }}
        className="focus-ring tap relative mt-4 flex w-full items-center justify-center gap-2 rounded-[var(--r-md)] border border-neon/30 bg-neon/[0.07] py-3 text-[13px] font-semibold text-neon"
      >
        <IconScan className="h-4 w-4" />
        Scan this match
      </ScanButton>
    </section>
  );
}

function Team({ team }: { team: Match['home'] }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2.5 text-center">
      <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full border border-white/10 bg-black/30">
        <Crest src={team.crest} alt={team.shortName} size={46} />
      </span>
      <p className="display w-full truncate text-[18px] text-chalk">{team.shortName}</p>
    </div>
  );
}

/* ---------------------------------------------------------------- the edge */

export interface EdgeReading {
  /** Which reading this is. `market` compares us with the bookmakers;
   *  `confidence` is the fallback for when nothing on the board is priced
   *  yet, which is normal for fixtures a week out. */
  kind: 'market' | 'confidence';
  points: number;
  label: string;
  outcome: string;
  href: string;
  series: number[];
}

/** "Your Edge".
 *
 *  The mock-up this was built from showed "+78% prediction accuracy", which is
 *  not a number this app has or wants: the measured figure is 52.5% against
 *  the market's 53.5%, and a win rate on a dashboard reads as a promise. The
 *  card keeps its job and reports something real instead — the fixture where
 *  the model disagrees with the bookmakers most, in percentage points, with
 *  the rest of today's disagreements behind it. */
export function EdgeCard({ edge }: { edge: EdgeReading | null }) {
  return (
    <section className="panel flex flex-col p-4 sm:p-5">
      <header className="flex items-center gap-2">
        <IconBolt className="h-[17px] w-[17px] text-neon" />
        <span className="text-[13.5px] font-semibold text-chalk">Your Edge</span>
      </header>

      {edge ? (
        <>
          <div className="relative mb-6 mt-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="stat text-[56px] text-chalk">
                {edge.kind === 'market' ? `+${edge.points.toFixed(1)}` : `${Math.round(edge.points)}`}
                <span className="ml-1 text-[18px] text-muted">
                  {edge.kind === 'market' ? 'pp' : '%'}
                </span>
              </p>
              <p className="mt-1 text-[12px] text-muted">
                {edge.kind === 'market' ? 'Biggest gap to the market' : 'Sharpest call on the board'}
              </p>
            </div>
            <Sparkline values={edge.series} />
          </div>

          <Link
            href={edge.href}
            className="focus-ring tap mt-auto flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-line bg-white/[0.02] px-3.5 py-3"
          >
            <span className="min-w-0">
              <span className="block truncate text-[12.5px] font-semibold text-chalk">
                {edge.label}
              </span>
              <span className="block truncate text-[11px] text-muted">{edge.outcome}</span>
            </span>
            <IconArrow className="h-4 w-4 shrink-0 text-faint" />
          </Link>
        </>
      ) : (
        <p className="mt-3 flex-1 text-[12.5px] leading-relaxed text-muted">
          Nothing is scheduled in the next week, so there is nothing to read yet.
        </p>
      )}

    </section>
  );
}

/** A plain polyline. No axis, no grid: it is there to show a shape. */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 96;
      const y = 34 - ((value - min) / span) * 30;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const last = points.split(' ').pop()!.split(',');

  return (
    <svg viewBox="0 0 100 38" className="h-[46px] w-[104px] shrink-0 overflow-visible">
      <polyline points={points} fill="none" stroke="#1CDF33" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="2.6" fill="#39FF14" />
    </svg>
  );
}

/* -------------------------------------------------------------- strapline */

export function Strapline() {
  return (
    <div className="flex items-center gap-4 py-2">
      <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-transparent to-neon/40" />
      <p className="strapline text-center">Smarter predictions. Deeper insights. Ahead of the game.</p>
      <span aria-hidden className="h-px flex-1 bg-gradient-to-l from-transparent to-neon/40" />
    </div>
  );
}
