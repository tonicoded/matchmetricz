/** The season simulator, drawn. Server component. */

import Link from 'next/link';
import type { Team } from '@/lib/types';
import type { SeasonSimulation, SimTeam } from '@/lib/model/simulate';
import { displayName } from '@/lib/providers/names';
import { Crest } from '../ui';
import { Hint } from '../analysis/parts';
import { teamPath } from '@/lib/teams';

export function chance(p: number): string {
  if (p <= 0) return '–';
  if (p < 0.001) return '<0.1%';
  if (p > 0.999 && p < 1) return '>99.9%';
  if (p >= 1) return '100%';
  return `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`;
}

export type TeamLookup = Map<string, Pick<Team, 'name' | 'shortName' | 'crest'>>;

function nameOf(teams: TeamLookup, id: string) {
  const t = teams.get(id);
  return { name: t?.shortName || t?.name || displayName(id), crest: t?.crest, href: t?.name ? teamPath(t) : null };
}

/** The three likeliest champions, as big cards. */
export function TitleContenders({
  sim,
  teams,
  accent,
}: {
  sim: SeasonSimulation;
  teams: TeamLookup;
  accent: string;
}) {
  const top = [...sim.teams].sort((a, b) => b.title - a.title).slice(0, 3).filter((t) => t.title > 0);
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {top.map((t, i) => {
        const { name, crest } = nameOf(teams, t.teamId);
        return (
          <div
            key={t.teamId}
            className={`relative min-w-0 overflow-hidden rounded-[18px] border px-3 py-4 sm:rounded-[22px] sm:px-5 sm:py-5 ${
              i === 0 ? 'border-white/[0.14] bg-[#101712]' : 'border-white/[0.07] bg-white/[0.02]'
            }`}
          >
            {i === 0 && (
              <span
                aria-hidden
                className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full blur-3xl"
                style={{ background: `radial-gradient(closest-side, ${accent}66, transparent)` }}
              />
            )}
            <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-white/10 bg-black/30 sm:h-11 sm:w-11 sm:rounded-[14px]">
                <Crest src={crest} alt={name} size={24} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-chalk sm:text-[15px]">{name}</p>
                <p className="hidden text-[11.5px] tabular text-muted sm:block">
                  {t.points} pts now · ~{Math.round(t.expectedPoints)} projected
                </p>
              </div>
            </div>
            <p className={`stat relative mt-3 text-[26px] leading-none sm:mt-4 sm:text-[44px] ${i === 0 ? 'text-chalk' : 'text-silver'}`}>
              {chance(t.title)}
            </p>
            <p className="relative mt-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-faint sm:text-[11.5px]">
              Title chance
            </p>
            <div className="relative mt-3 h-[6px] rounded-full bg-white/[0.06]">
              <span
                className="absolute inset-y-0 left-0 origin-left animate-bar-in rounded-full"
                style={{ width: `${Math.max(1, t.title * 100)}%`, background: i === 0 ? 'var(--neon)' : 'rgba(255,255,255,0.45)' }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Every club: where it stands, where it is heading, and the full spread of
 *  finishing positions across the simulated seasons. */
export function SimulationTable({
  sim,
  teams,
  showDistribution = true,
}: {
  sim: SeasonSimulation;
  teams: TeamLookup;
  showDistribution?: boolean;
}) {
  const n = sim.teams.length;
  const { top, relegation } = sim.zones;
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-[10.5px] font-semibold uppercase tracking-[0.07em] text-faint">
              <th className="py-3 pl-5 pr-2 sm:pl-6">#</th>
              <th className="px-2 py-3">Team</th>
              <th className="px-2 py-3 text-right">Pts</th>
              <th className="px-2 py-3 text-right">
                <span className="inline-flex items-center gap-1">
                  Proj.
                  <Hint>Average final points across all simulated seasons.</Hint>
                </span>
              </th>
              <th className="px-2 py-3 text-right">Title</th>
              <th className="px-2 py-3 text-right">Top {top}</th>
              {relegation > 0 && <th className="px-2 py-3 text-right">Bottom {relegation}</th>}
              {showDistribution && (
                <th className="hidden px-2 py-3 pr-5 md:table-cell sm:pr-6">
                  <span className="inline-flex items-center gap-1">
                    Finishing position, 1 → {n}
                    <Hint>Each square is one league position. The brighter it is, the more often the club finished there.</Hint>
                  </span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sim.teams.map((t, index) => (
              <Row key={t.teamId} t={t} index={index} teams={teams} n={n} top={top} relegation={relegation} showDistribution={showDistribution} />
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line bg-black/20 px-5 py-3 text-[11.5px] leading-relaxed text-faint sm:px-6">
        {sim.runs.toLocaleString('en-GB')} simulated seasons of the {sim.remaining} fixtures still to play, each one
        drawn from the model&rsquo;s own score distribution for that match. Ordered by average finishing position.
        Ties are broken on goal difference, then goals scored.
      </p>
    </div>
  );
}

function Row({
  t,
  index,
  teams,
  n,
  top,
  relegation,
  showDistribution,
}: {
  t: SimTeam;
  index: number;
  teams: TeamLookup;
  n: number;
  top: number;
  relegation: number;
  showDistribution: boolean;
}) {
  const { name, crest, href } = nameOf(teams, t.teamId);
  const zoneLine = index === top - 1 ? 'border-b-white/20' : index === n - relegation - 1 ? 'border-b-loss/40' : 'border-b-white/[0.04]';
  const peak = Math.max(...t.positions);
  return (
    <tr className={`border-b ${zoneLine} last:border-b-0 hover:bg-white/[0.02]`}>
      <td className="py-2.5 pl-5 pr-2 tabular text-faint sm:pl-6">{index + 1}</td>
      <td className="px-2 py-2.5">
        <span className="flex min-w-0 items-center gap-2.5">
          <Crest src={crest} alt={name} size={20} />
          {href ? (
            <Link href={href} className="truncate font-semibold text-chalk hover:underline">{name}</Link>
          ) : (
            <span className="truncate font-semibold text-chalk">{name}</span>
          )}
        </span>
      </td>
      <td className="px-2 py-2.5 text-right tabular text-silver">{t.points}</td>
      <td className="px-2 py-2.5 text-right tabular font-semibold text-chalk">{Math.round(t.expectedPoints)}</td>
      <td className={`px-2 py-2.5 text-right tabular ${t.title >= 0.2 ? 'font-semibold text-neon' : t.title > 0 ? 'text-silver' : 'text-faint'}`}>
        {chance(t.title)}
      </td>
      <td className={`px-2 py-2.5 text-right tabular ${t.top >= 0.5 ? 'font-semibold text-chalk' : t.top > 0 ? 'text-silver' : 'text-faint'}`}>
        {chance(t.top)}
      </td>
      {relegation > 0 && (
        <td className={`px-2 py-2.5 text-right tabular ${t.relegation >= 0.3 ? 'font-semibold text-loss' : t.relegation > 0 ? 'text-silver' : 'text-faint'}`}>
          {chance(t.relegation)}
        </td>
      )}
      {showDistribution && (
        <td className="hidden px-2 py-2.5 pr-5 md:table-cell sm:pr-6">
          <span className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${n}, minmax(6px, 1fr))` }}>
            {t.positions.map((p, pos) => {
              const zone = pos < top ? 'top' : relegation > 0 && pos >= n - relegation ? 'down' : 'mid';
              const strength = peak > 0 ? p / peak : 0;
              const base = zone === 'top' ? '28,223,51' : zone === 'down' ? '232,112,123' : '235,240,236';
              return (
                <span
                  key={pos}
                  title={`${pos + 1}${suffix(pos + 1)}: ${chance(p)}`}
                  className="h-[16px] rounded-[3px]"
                  style={{ background: p > 0 ? `rgba(${base},${0.08 + strength * 0.82})` : 'rgba(255,255,255,0.03)' }}
                />
              );
            })}
          </span>
        </td>
      )}
    </tr>
  );
}

function suffix(n: number) {
  return n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th';
}

/** One line per league for the hub page. */
export function RaceSummary({
  sim,
  teams,
  href,
  name,
  accent,
  badge,
}: {
  sim: SeasonSimulation;
  teams: TeamLookup;
  href: string;
  name: string;
  accent: string;
  badge?: string;
}) {
  const leaders = [...sim.teams].sort((a, b) => b.title - a.title).slice(0, 4);
  const danger = [...sim.teams].sort((a, b) => b.relegation - a.relegation).slice(0, 3).filter((t) => t.relegation > 0.02);
  return (
    <Link
      href={href}
      className="focus-ring group card relative flex flex-col overflow-hidden px-5 py-5 transition-colors hover:border-white/20 sm:px-6"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full opacity-70 blur-3xl"
        style={{ background: `radial-gradient(closest-side, ${accent}55, transparent)` }}
      />
      <div className="relative flex items-center gap-3">
        {badge && <Crest src={badge} alt={name} size={30} />}
        <p className="text-[16px] font-semibold text-chalk">{name}</p>
        <span className="ml-auto text-[11.5px] tabular text-faint">{sim.roundsLeft} rounds left</span>
      </div>
      <p className="relative mt-4 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint">Title</p>
      <ul className="relative mt-2 flex flex-col gap-2">
        {leaders.map((t, i) => {
          const { name: team, crest } = nameOf(teams, t.teamId);
          return (
            <li key={t.teamId} className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5">
              <Crest src={crest} alt={team} size={18} />
              <span className="relative h-[22px] overflow-hidden rounded-[7px] bg-white/[0.04]">
                <span
                  className="absolute inset-y-0 left-0 origin-left animate-bar-in rounded-[7px]"
                  style={{ width: `${Math.max(1, t.title * 100)}%`, background: i === 0 ? 'rgba(28,223,51,0.55)' : 'rgba(255,255,255,0.16)' }}
                />
                <span className="absolute inset-0 flex items-center px-2 text-[12px] font-semibold text-chalk">{team}</span>
              </span>
              <span className={`w-14 text-right text-[13px] font-semibold tabular ${i === 0 ? 'text-neon' : 'text-silver'}`}>{chance(t.title)}</span>
            </li>
          );
        })}
      </ul>
      {danger.length > 0 && (
        <p className="relative mt-4 text-[12px] leading-relaxed text-muted">
          <span className="font-semibold text-loss">Most at risk:</span>{' '}
          {danger.map((t, i) => (
            <span key={t.teamId}>
              {i > 0 && ', '}
              {nameOf(teams, t.teamId).name} <span className="tabular">{chance(t.relegation)}</span>
            </span>
          ))}
        </p>
      )}
      <p className="relative mt-4 text-[12px] font-semibold text-silver transition-transform group-hover:translate-x-0.5">
        Full simulation →
      </p>
    </Link>
  );
}
