import Link from 'next/link';
import type { Match, Prediction } from '@/lib/types';
import { Crest, pct, shownProbabilities } from './ui';
import { KickoffTime, matchHref } from './MatchCard';
import { ScanButton } from './ScanButton';
import { IconArrow, IconBolt, IconCrown, IconPlay, IconScan, IconTarget } from './icons';

/* ------------------------------------------------------------------- hero */

/** The banner.
 *
 *  One photograph, bled off the right edge and faded into the page so the
 *  headline never sits on top of detail. The picture is 105 kB of WebP and is
 *  the only decorative image in the app. */
export function HeroBanner() {
  return (
    <section className="panel relative isolate overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/stadium.webp"
        alt=""
        aria-hidden
        fetchPriority="high"
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-full object-cover object-[72%_center] opacity-[0.78] sm:w-[72%]"
      />
      {/* Two washes, not one: a hard fade from the left so type always lands
          on near-black, and a short one from the bottom so the strapline does
          not sit in the grass. */}
      <span
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, #000100 0%, rgba(0,1,0,0.97) 28%, rgba(0,1,0,0.72) 48%, rgba(0,1,0,0.15) 72%, transparent 100%)',
        }}
      />
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-24"
        style={{ background: 'linear-gradient(0deg, rgba(0,1,0,0.85), transparent)' }}
      />

      <div className="relative px-5 py-10 sm:px-10 sm:py-14 lg:py-16">
        <h1 className="display text-[clamp(2.2rem,11vw,3.4rem)] text-chalk sm:text-[62px] lg:text-[76px]">
          <span>Match</span>
          <span className="text-neon">Metricz</span>
        </h1>
        <p className="mt-2 text-[16px] font-semibold text-chalk sm:text-[21px]">
          Football Intelligence. Powered by AI.
        </p>
        <p className="mt-1.5 text-[13px] text-muted sm:text-[14.5px]">
          Scan. Predict. Analyse. Stay ahead of the game.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/scanner" className="btn btn-glow group !rounded-full !py-2.5 !pl-5 !pr-2.5">
            Start Match Scanner
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#04120a]/15">
              <IconArrow className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
          <Link href="/about-data" className="btn btn-ghost !rounded-full !py-2.5 !pl-2.5 !pr-5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line-strong">
              <IconPlay className="h-3 w-3 fill-current" />
            </span>
            Explore Features
          </Link>
        </div>
      </div>
    </section>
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
  const homeLeads = p.home >= p.away;

  return (
    <section className="panel flex flex-col p-4 sm:p-5">
      <header className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <IconTarget className="h-[17px] w-[17px] text-neon" />
          <span className="text-[13.5px] font-semibold text-chalk">Match Prediction</span>
        </span>
        <Link
          href={matchHref(match)}
          className="focus-ring group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line-strong px-3.5 py-1.5 text-[12px] font-medium text-silver transition-colors hover:border-chalk/40 hover:text-chalk"
        >
          View Details
          <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </header>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Team team={match.home} />
          <div className="shrink-0 px-1 text-center">
            <p className="text-[11px] text-faint">
              <KickoffTime iso={match.kickoff} withDate />
            </p>
            <p className="display mt-1 text-[22px] text-silver">VS</p>
          </div>
          <Team team={match.away} />
        </div>

        <span aria-hidden className="hidden w-px self-stretch bg-line lg:block" />

        <div className="min-w-0">
          <p className="text-center text-[12px] font-semibold text-silver lg:text-left">
            Win Probability
          </p>
          <div className="mt-2 flex items-start justify-center gap-7 lg:justify-start">
            <Chance label={match.home.shortName} value={p.home} lead={homeLeads} />
            <Chance label={match.away.shortName} value={p.away} lead={!homeLeads} />
          </div>
          <div className="mt-3 flex h-[5px] overflow-hidden rounded-full bg-white/[0.06]">
            <span style={{ width: `${p.home * 100}%`, background: 'rgba(28,223,51,0.75)' }} />
            <span style={{ width: `${p.draw * 100}%`, background: 'rgba(255,255,255,0.16)' }} />
            <span style={{ width: `${p.away * 100}%`, background: 'rgba(255,255,255,0.07)' }} />
          </div>
          <p className="mt-1.5 text-center text-[11px] text-faint lg:text-left">
            Draw {pct(p.draw)} · model calls {prediction.predictedScore.home}&ndash;
            {prediction.predictedScore.away}
          </p>
        </div>
      </div>

      <ScanButton
        label={`Scan ${match.home.name} against ${match.away.name}`}
        target={{
          href: matchHref(match),
          leagueName: match.leagueId,
          home: { name: match.home.shortName, crest: match.home.crest },
          away: { name: match.away.shortName, crest: match.away.crest },
        }}
        className="focus-ring tap mt-4 flex w-full items-center justify-center gap-2 rounded-[var(--r-md)] border border-neon/30 bg-neon/[0.07] py-2.5 text-[12.5px] font-semibold text-neon"
      >
        <IconScan className="h-4 w-4" />
        Scan this match
      </ScanButton>
    </section>
  );
}

function Team({ team }: { team: Match['home'] }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <Crest src={team.crest} alt={team.shortName} size={48} />
      <p className="w-full truncate text-[12.5px] font-semibold text-chalk">{team.shortName}</p>
    </div>
  );
}

function Chance({ label, value, lead }: { label: string; value: number; lead: boolean }) {
  return (
    <div className="min-w-0">
      <p className={`stat text-[30px] ${lead ? 'text-neon' : 'text-chalk'}`}>{pct(value)}</p>
      <p className="mt-1 truncate text-[11.5px] text-muted">{label}</p>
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
          <div className="relative mt-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="stat text-[40px] text-chalk">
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
            className="focus-ring tap mt-4 flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-line bg-white/[0.02] px-3.5 py-2.5"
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

      <Link
        href="/premium"
        className="focus-ring mt-auto flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-[#E8B23A]/25 bg-[#E8B23A]/[0.07] px-3.5 py-2.5 pt-2.5 transition-colors hover:border-[#E8B23A]/45"
      >
        <span className="flex items-center gap-2">
          <IconCrown className="h-4 w-4 text-[#E8B23A]" />
          <span className="text-[12.5px] font-semibold text-[#F0C868]">Premium</span>
        </span>
        <IconArrow className="h-4 w-4 text-[#E8B23A]/70" />
      </Link>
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
