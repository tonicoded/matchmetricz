import Link from 'next/link';
import type { Match, Prediction } from '@/lib/types';
import { league } from '@/lib/config/leagues';
import { Crest, pct, shownProbabilities } from './ui';
import { KickoffTime, matchHref } from './MatchCard';
import { IconArrow } from './icons';

export interface FeaturedFixture {
  match: Match;
  prediction: Prediction;
}

/** Which outcome the model calls. */
function callOf(p: { home: number; draw: number; away: number }) {
  if (p.home >= p.draw && p.home >= p.away) return 'home' as const;
  if (p.away >= p.draw && p.away >= p.home) return 'away' as const;
  return 'draw' as const;
}

/** One club in the featured fixture: crest, name, and its chance.
 *
 *  The called side gets a glow behind the crest and the neon figure. It is
 *  the only colour in the panel, so the call reads from across the room. */
function Contender({
  team,
  value,
  leading,
}: {
  team: Match['home'];
  value: number;
  leading: boolean;
}) {
  return (
    <div className="relative flex min-w-0 flex-col items-center gap-3 text-center">
      {leading && (
        <span
          aria-hidden
          className="pointer-events-none absolute -top-5 left-1/2 h-[128px] w-[128px] -translate-x-1/2 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(28,223,51,0.26) 0%, transparent 68%)',
          }}
        />
      )}
      <span className="relative">
        <Crest src={team.crest} alt={team.shortName} size={68} />
      </span>
      <p
        className={`display w-full truncate text-[15px] uppercase ${
          leading ? 'text-chalk' : 'text-muted'
        }`}
      >
        {team.shortName}
      </p>
      {/* Three tabular digits at 40px are wider than a third of a 320px phone,
          and there are two of these side by side. The clamp holds 40px from
          about 445px up and gives way below it, so the small screens keep the
          crests their full size instead of the figure keeping its own. */}
      <p className={`stat text-[clamp(30px,9vw,40px)] ${leading ? 'text-neon' : 'text-silver'}`}>
        {pct(value)}
      </p>
    </div>
  );
}

function FeaturedPanel({ featured }: { featured: FeaturedFixture }) {
  const { match, prediction } = featured;
  const config = league(match.leagueId);
  const probabilities = shownProbabilities(prediction);
  const call = callOf(probabilities);
  const live = match.state === 'live';

  return (
    <div className="relative flex flex-col justify-center px-5 py-8 sm:px-8 lg:py-9">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2">
          {live ? (
            <>
              <span className="relative flex h-2 w-2 items-center justify-center">
                <span className="absolute h-2 w-2 animate-ping rounded-full bg-neon/60" />
                <span className="relative h-[5px] w-[5px] rounded-full bg-neon" />
              </span>
              <span className="eyebrow !text-neon">Live now</span>
            </>
          ) : (
            <span className="eyebrow !text-neon">Biggest match next</span>
          )}
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-faint">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: config?.accent ?? '#8A948E' }}
          />
          <span className="truncate">{config?.shortName}</span>
        </span>
      </div>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-4">
        <Contender
          team={match.home}
          value={probabilities.home}
          leading={call === 'home'}
        />

        <div className="flex shrink-0 flex-col items-center gap-2 pt-5">
          <span className="display text-[20px] text-faint">VS</span>
          <span className="eyebrow !text-[9px]">Draw</span>
          <span
            className={`text-[14px] font-semibold tabular ${
              call === 'draw' ? 'text-neon' : 'text-muted'
            }`}
          >
            {pct(probabilities.draw)}
          </span>
        </div>

        <Contender
          team={match.away}
          value={probabilities.away}
          leading={call === 'away'}
        />
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
        <p className="min-w-0 truncate text-[11.5px] text-muted">
          {live ? (
            <>Model called {prediction.predictedScore.home}&ndash;{prediction.predictedScore.away}</>
          ) : (
            <>
              <KickoffTime iso={match.kickoff} withDate /> &middot; predicted{' '}
              <span className="tabular font-medium text-silver">
                {prediction.predictedScore.home}&ndash;{prediction.predictedScore.away}
              </span>
            </>
          )}
        </p>
        <Link
          href={matchHref(match)}
          className="focus-ring group inline-flex shrink-0 items-center gap-1 rounded-md text-[12px] font-semibold text-chalk transition-colors hover:text-neon"
        >
          Breakdown
          <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </div>
  );
}

export function Hero({
  fixtures,
  leagues,
  featured,
}: {
  fixtures: number;
  leagues: number;
  featured?: FeaturedFixture | null;
}) {
  return (
    <section className="relative overflow-hidden rounded-[24px] border border-line bg-[#050706]">
      {/* Light, not drawing. Two soft washes give the panel depth without
          putting a picture of anything on it. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(90% 120% at 78% 8%, rgba(28,223,51,0.14) 0%, rgba(28,223,51,0.04) 38%, transparent 70%), linear-gradient(104deg, transparent 52%, rgba(28,223,51,0.045) 66%, transparent 82%)',
        }}
      />

      <div
        /* grid-cols-1 is not cosmetic: a grid's implicit track is `auto`, which
           refuses to go below its content's min-content width, so on a 320px
           phone the hero pushed itself past the screen edge and the section's
           overflow-hidden simply cut it off. An explicit minmax(0,1fr) track
           lets it shrink. */
        className={`relative grid grid-cols-1 ${
          featured ? 'xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]' : ''
        }`}
      >
        <div className="flex flex-col justify-center px-5 pb-9 pt-10 sm:px-10 sm:pt-12 lg:py-11">
          <p className="eyebrow">Football intelligence</p>

          {/* "MatchMetricz" is one unbreakable word that cannot wrap, so every
              size here has to fit the column it sits in, not the window. The
              sidebar costs 252px from lg, and the featured panel another 420
              from xl; each step down is the measured width of the word at that
              size plus the padding around it. */}
          <h1 className="display mt-3.5 text-[clamp(2rem,10.5vw,3rem)] text-chalk sm:text-[58px] lg:text-[66px] xl:text-[68px]">
            <span>Match</span>
            <span className="brand-text">Metricz</span>
          </h1>

          <p className="mt-5 max-w-[27rem] text-[14px] leading-relaxed text-silver sm:text-[15px]">
            A probability, a predicted scoreline and the reasoning behind it — for every fixture in
            Europe&rsquo;s top competitions.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Link href="/predictions" className="btn btn-primary group">
              Today&rsquo;s predictions
              <IconArrow className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link href="/matches" className="btn btn-ghost">
              Today&rsquo;s fixtures
            </Link>
          </div>
        </div>

        {featured && (
          <div className="border-t border-line bg-white/[0.012] lg:border-l lg:border-t-0">
            <FeaturedPanel featured={featured} />
          </div>
        )}
      </div>

      {/* Facts, not slogans. Every figure here is counted, never asserted. */}
      <dl className="relative grid grid-cols-3 border-t border-line">
        {[
          { label: 'Fixtures modelled', value: String(fixtures) },
          { label: 'Competitions', value: String(leagues) },
          { label: 'Data sources', value: 'Free' },
        ].map((item, index) => (
          <div
            key={item.label}
            className={`px-4 py-4 sm:px-10 sm:py-5 ${index > 0 ? 'border-l border-line' : ''}`}
          >
            <dd className="stat text-[22px] text-chalk sm:text-[28px]">{item.value}</dd>
            <dt className="mt-1.5 text-[11px] font-medium leading-tight text-muted sm:text-[12px]">
              {item.label}
            </dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
