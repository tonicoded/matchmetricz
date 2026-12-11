import Link from 'next/link';
import type { Match, Prediction, StandingRow } from '@/lib/types';
import { league as leagueConfig } from '@/lib/config/leagues';
import { Crest, FormChips, LiveDot, shownProbabilities } from '../ui';
import { IconClock } from '../icons';
import { Countdown, LocalKickoff } from './client';
import { ProbabilityStrip } from './parts';
import { alpha, type Tones } from './tone';
import { hasTeamPage, teamPath } from '@/lib/teams';

function ordinal(n: number): string {
  const s = n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th';
  return `${n}${s}`;
}

/** The top of the analysis page. The two clubs' colours light the panel from
 *  their own side, which is the whole identity system for the page below:
 *  every chart that leans left leans in the home colour. */
export function MatchHero({
  match,
  prediction,
  venue,
  tones,
  rows,
  form,
  leagueBadge,
}: {
  match: Match;
  prediction: Prediction;
  venue?: string;
  tones: Tones;
  rows: { home?: StandingRow; away?: StandingRow };
  form: { home: ('W' | 'D' | 'L')[]; away: ('W' | 'D' | 'L')[] };
  leagueBadge?: string;
}) {
  const config = leagueConfig(match.leagueId);
  const probabilities = shownProbabilities(prediction);

  return (
    <section className="relative isolate overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#0c110e] shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)]">
      {/* Light. Two club glows, a neon haze in the middle and a pitch drawn
          faintly underneath. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <span
          className="absolute -left-[18%] -top-[40%] h-[140%] w-[70%] animate-glow-drift rounded-full blur-3xl"
          style={{ background: `radial-gradient(closest-side, ${alpha(tones.home, 0.34)}, transparent)` }}
        />
        <span
          className="absolute -right-[18%] -top-[40%] h-[140%] w-[70%] animate-glow-drift rounded-full blur-3xl [animation-delay:-7s]"
          style={{ background: `radial-gradient(closest-side, ${alpha(tones.away, 0.3)}, transparent)` }}
        />
        <span
          className="absolute left-1/2 top-[30%] h-[70%] w-[46%] -translate-x-1/2 rounded-full blur-3xl"
          style={{ background: 'radial-gradient(closest-side, rgba(28,223,51,0.10), transparent)' }}
        />
        <svg viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full opacity-[0.07]">
          <g fill="none" stroke="#fff" strokeWidth="1.5">
            <rect x="20" y="20" width="960" height="380" rx="4" />
            <line x1="500" y1="20" x2="500" y2="400" />
            <circle cx="500" cy="210" r="70" />
            <rect x="20" y="110" width="130" height="200" />
            <rect x="850" y="110" width="130" height="200" />
            <rect x="20" y="160" width="48" height="100" />
            <rect x="932" y="160" width="48" height="100" />
          </g>
        </svg>
        <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0c110e] to-transparent" />
      </div>

      <div className="px-4 pb-5 pt-4 sm:px-8 sm:pb-8 sm:pt-6">
        {/* Meta row */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Link
            href={`/leagues/${match.leagueId}`}
            className="glass inline-flex items-center gap-2 rounded-full py-1 pl-1.5 pr-3 text-[12px] font-semibold text-silver transition-colors hover:text-chalk"
          >
            {leagueBadge ? (
              <Crest src={leagueBadge} alt={config?.shortName ?? ''} size={20} />
            ) : (
              <span className="ml-1 h-2 w-2 rounded-full" style={{ background: config?.accent }} />
            )}
            {config?.name}
          </Link>
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            {match.state === 'live' && (
              <span className="glass inline-flex items-center gap-2 rounded-full px-3 py-1">
                <LiveDot label={match.clock ?? 'Live'} />
              </span>
            )}
            {match.state === 'pre' && (
              <span className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold text-chalk">
                <IconClock className="h-3.5 w-3.5 text-neon" />
                Kick-off <Countdown iso={match.kickoff} />
              </span>
            )}
            {match.state === 'post' && (
              <span className="glass rounded-full px-3 py-1 font-semibold uppercase tracking-wide text-silver">Full time</span>
            )}
            {venue && <span className="glass hidden rounded-full px-3 py-1 text-muted sm:inline-flex">{venue}</span>}
          </div>
        </div>

        <h1 className="mt-4 text-[12.5px] font-semibold tracking-wide text-muted sm:text-[13px]">
          {match.home.name} vs {match.away.name}{' '}
          <span className="text-faint">
            · {match.state === 'post' ? 'result & analysis' : 'prediction & preview'}
          </span>
        </h1>

        {/* Teams and the centre */}
        <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:mt-8 sm:gap-6">
          <Side team={match.home} tone={tones.home} row={rows.home} form={form.home} align="home" leagueId={match.leagueId} />
          <div className="text-center">
            {match.score && match.state !== 'pre' ? (
              <p className="display text-[52px] text-chalk sm:text-[88px]">
                {match.score.home}
                <span className="px-2 text-white/30">:</span>
                {match.score.away}
              </p>
            ) : (
              <p className="display text-[30px] text-chalk sm:text-[56px]">
                <LocalKickoff iso={match.kickoff} />
              </p>
            )}
            {match.statusDetail && match.state !== 'pre' && (
              <p className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-faint">{match.statusDetail}</p>
            )}
          </div>
          <Side team={match.away} tone={tones.away} row={rows.away} form={form.away} align="away" leagueId={match.leagueId} />
        </div>

        {/* The answer, in one strip */}
        <div className="mt-7 sm:mt-10">
          <p className="mb-3 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
            <span>
              {prediction.live ? 'Win chance right now' : match.state === 'post' ? 'The call before kick-off' : 'Win chance'}
            </span>
            <span className="hidden sm:inline">Model {prediction.modelVersion}</span>
          </p>
          <ProbabilityStrip
            probabilities={probabilities}
            tones={tones}
            names={{ home: match.home.shortName, away: match.away.shortName }}
          />
        </div>
      </div>
    </section>
  );
}

function Side({
  team,
  tone,
  row,
  form,
  align,
  leagueId,
}: {
  leagueId: Match['leagueId'];
  team: Match['home'];
  tone: string;
  row?: StandingRow;
  form: ('W' | 'D' | 'L')[];
  align: 'home' | 'away';
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-3 text-center">
      <div className="relative animate-pop-in">
        <span
          aria-hidden
          className="absolute inset-[-28%] rounded-full blur-2xl"
          style={{ background: `radial-gradient(closest-side, ${alpha(tone, 0.45)}, transparent)` }}
        />
        <span
          className="relative flex h-[76px] w-[76px] items-center justify-center rounded-full border border-white/10 bg-black/30 backdrop-blur sm:h-[124px] sm:w-[124px]"
          style={{ boxShadow: `0 0 0 4px ${alpha(tone, 0.12)}, inset 0 1px 0 rgba(255,255,255,0.12)` }}
        >
          <span className="hidden sm:block">
            <Crest src={team.crest} alt={team.shortName} size={78} />
          </span>
          <span className="sm:hidden">
            <Crest src={team.crest} alt={team.shortName} size={48} />
          </span>
        </span>
      </div>
      <div className="min-w-0 max-w-full">
        <p className="display truncate text-[18px] leading-tight text-chalk sm:text-[30px]">
          {hasTeamPage(leagueId) ? (
            <Link href={teamPath(team)} className="hover:underline decoration-white/30 underline-offset-4">
              <span className="sm:hidden">{team.shortName}</span>
              <span className="hidden sm:inline">{team.name}</span>
            </Link>
          ) : (
            <>
              <span className="sm:hidden">{team.shortName}</span>
              <span className="hidden sm:inline">{team.name}</span>
            </>
          )}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 text-[11.5px] text-muted sm:text-[12.5px]">
          <span className="font-semibold uppercase tracking-wide" style={{ color: tone }}>
            {align === 'home' ? 'Home' : 'Away'}
          </span>
          {row && (
            <span className="tabular">
              {ordinal(row.rank)} · {row.points} pts
            </span>
          )}
        </p>
      </div>
      {form.length > 0 && (
        <span className="hidden sm:block">
          <FormChips results={form} max={6} />
        </span>
      )}
    </div>
  );
}
