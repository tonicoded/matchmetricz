/** The starting elevens, drawn where they actually stand.
 *
 *  A team sheet as a list tells you who plays. A team sheet on a pitch tells
 *  you the shape — that the full-back is the only width on the left, that
 *  there are two holding midfielders and nobody between them. Nothing here is
 *  invented: every position comes from the source's own abbreviation for that
 *  player, and where it gives none, the player drops into midfield rather than
 *  being guessed into a role.
 */

import type { LineupPlayer, Lineups, Match, Team, TeamLineup } from '@/lib/types';
import { type Kit, type Placed, kitsFor, place, surname } from '@/lib/pitch';
import { Crest, Empty } from './ui';

/* ------------------------------------------------------------------- markup */

/** The grass and its markings.
 *
 *  Drawn in a 500×700 box and scaled uniformly by a fixed container ratio, so
 *  the circles stay circles at every width. Line opacity is deliberately low:
 *  the markings are there to say "pitch", not to be read. */
function PitchMarkings() {
  const line = 'rgba(255,255,255,0.13)';
  return (
    <svg
      viewBox="0 0 500 700"
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
      fill="none"
      stroke={line}
      strokeWidth="1.4"
    >
      <defs>
        <linearGradient id="turf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0a2010" />
          <stop offset="48%" stopColor="#06180b" />
          <stop offset="100%" stopColor="#0a2010" />
        </linearGradient>
        <radialGradient id="turf-glow" cx="50%" cy="50%" r="62%">
          <stop offset="0%" stopColor="rgba(28,223,51,0.10)" />
          <stop offset="100%" stopColor="rgba(28,223,51,0)" />
        </radialGradient>
      </defs>

      <rect x="0" y="0" width="500" height="700" fill="url(#turf)" stroke="none" />
      {/* Mown bands. Seven of them, alternating, at an opacity you notice only
          once you look for it. */}
      {Array.from({ length: 7 }, (_, i) => (
        <rect
          key={i}
          x="0"
          y={i * 100}
          width="500"
          height="100"
          fill={i % 2 ? 'rgba(255,255,255,0.016)' : 'rgba(0,0,0,0.10)'}
          stroke="none"
        />
      ))}
      <rect x="0" y="0" width="500" height="700" fill="url(#turf-glow)" stroke="none" />

      <rect x="18" y="16" width="464" height="668" rx="2" />
      <line x1="18" y1="350" x2="482" y2="350" />
      <circle cx="250" cy="350" r="62" />
      <circle cx="250" cy="350" r="2.6" fill={line} stroke="none" />

      {/* Penalty areas, six-yard boxes, spots and the D at both ends. */}
      <rect x="117" y="16" width="266" height="100" />
      <rect x="182" y="16" width="136" height="38" />
      <circle cx="250" cy="86" r="2.6" fill={line} stroke="none" />
      <path d="M 196 116 A 62 62 0 0 0 304 116" />

      <rect x="117" y="584" width="266" height="100" />
      <rect x="182" y="646" width="136" height="38" />
      <circle cx="250" cy="614" r="2.6" fill={line} stroke="none" />
      <path d="M 196 584 A 62 62 0 0 1 304 584" />

      <path d="M 18 30 A 14 14 0 0 0 32 16" />
      <path d="M 482 30 A 14 14 0 0 1 468 16" />
      <path d="M 18 670 A 14 14 0 0 1 32 684" />
      <path d="M 482 670 A 14 14 0 0 0 468 684" />
    </svg>
  );
}

function Badges({ player }: { player: LineupPlayer }) {
  const stats = player.stats;
  const goals = stats?.goals ?? 0;
  const red = (stats?.redCards ?? 0) > 0;
  const yellow = (stats?.yellowCards ?? 0) > 0;
  if (!goals && !red && !yellow && !player.subbedOut) return null;

  return (
    <span className="pointer-events-none absolute -right-1.5 -top-1 flex flex-col items-end gap-[3px]">
      {goals > 0 && (
        <span
          className="flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-neon px-[3px] text-[9px] font-bold leading-none text-[color:var(--on-neon)] shadow-[0_1px_4px_rgba(0,0,0,0.5)]"
          title={goals > 1 ? `${goals} goals` : '1 goal'}
        >
          {goals > 1 ? goals : '⚽'}
        </span>
      )}
      {(red || yellow) && (
        <span
          className="h-[13px] w-[9px] rounded-[2px] shadow-[0_1px_4px_rgba(0,0,0,0.55)]"
          style={{ background: red ? '#e5342b' : '#f5c518' }}
          title={red ? 'Red card' : 'Booked'}
        />
      )}
      {player.subbedOut && (
        <span
          className="flex h-[14px] w-[14px] items-center justify-center rounded-full bg-[#0b0f0c] text-[9px] font-bold leading-none text-[#ff8a7a] ring-1 ring-white/15"
          title="Substituted off"
        >
          ↓
        </span>
      )}
    </span>
  );
}

function Shirt({ placed, kit }: { placed: Placed; kit: Kit }) {
  const { player } = placed;
  return (
    <div
      className="absolute flex w-[62px] -translate-x-1/2 -translate-y-1/2 flex-col items-center sm:w-[76px]"
      style={{ left: `${placed.x * 100}%`, top: `${placed.y * 100}%` }}
    >
      <span className="relative">
        <span
          className="flex h-[27px] w-[27px] items-center justify-center rounded-full text-[11px] font-bold tabular leading-none shadow-[0_2px_8px_rgba(0,0,0,0.45)] sm:h-[32px] sm:w-[32px] sm:text-[12.5px]"
          style={{ background: kit.fill, color: kit.ink, boxShadow: `inset 0 0 0 1.5px ${kit.ring}, 0 2px 8px rgba(0,0,0,0.45)` }}
        >
          {player.jersey ?? ''}
        </span>
        <Badges player={player} />
      </span>
      <span className="mt-1 max-w-full truncate rounded-[5px] bg-[rgba(2,8,4,0.72)] px-1 py-[1px] text-[9.5px] font-medium leading-[1.35] text-chalk sm:text-[10.5px]">
        {surname(player.name)}
      </span>
    </div>
  );
}

function SideLabel({
  team,
  lineup,
  kit,
  align,
}: {
  team: Team;
  lineup: TeamLineup;
  kit: Kit;
  align: 'top' | 'bottom';
}) {
  return (
    // Hard against the corner flag, because the centre of the goal line is
    // where the goalkeeper stands and a label there sits on top of him.
    <div
      className={`absolute left-2 z-10 flex items-center gap-2 rounded-full border border-white/10 bg-[rgba(2,8,4,0.78)] px-2.5 py-1 backdrop-blur-sm ${
        align === 'top' ? 'top-2' : 'bottom-2'
      }`}
    >
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: kit.fill }} />
      <Crest src={team.crest} alt={team.shortName} size={15} />
      <span className="max-w-[120px] truncate text-[11px] font-semibold text-chalk sm:max-w-none">
        {team.shortName}
      </span>
      {lineup.formation && (
        <span className="tabular text-[10.5px] text-muted">{lineup.formation}</span>
      )}
    </div>
  );
}

function Bench({ team, lineup, kit }: { team: Team; lineup: TeamLineup; kit: Kit }) {
  if (!lineup.bench.length) return null;
  const used = lineup.bench.filter((p) => p.subbedIn);
  const unused = lineup.bench.filter((p) => !p.subbedIn);

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: kit.fill }} />
        <p className="min-w-0 truncate text-[11.5px] font-semibold text-silver">{team.shortName}</p>
        <span className="eyebrow !text-[9.5px]">Bench</span>
      </div>

      {used.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1">
          {used.map((player) => (
            <li key={player.name} className="flex items-baseline gap-2 text-[11.5px]">
              <span className="w-[17px] shrink-0 text-right tabular text-faint">
                {player.jersey ?? '—'}
              </span>
              <span className="min-w-0 flex-1 truncate text-chalk">{player.name}</span>
              <span className="shrink-0 text-[10px] font-semibold text-neon">on</span>
              {(player.stats?.goals ?? 0) > 0 && (
                <span className="shrink-0 text-[10px] text-neon">⚽</span>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-2 text-[11px] leading-relaxed text-faint">
        {unused.map((p) => surname(p.name)).join(' · ')}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------- public */

export function PitchLineups({ match, lineups }: { match: Match; lineups?: Lineups }) {
  const home = lineups?.home;
  const away = lineups?.away;

  if (!lineups?.confirmed || !home || !away) {
    return (
      <Empty
        title="Team sheets not out yet"
        detail={
          match.state === 'pre'
            ? 'Clubs name their side about an hour before kick-off. The pitch fills in as soon as they do.'
            : 'The source did not publish a starting eleven for this fixture.'
        }
      />
    );
  }

  const kits = kitsFor(match.home, match.away);
  const homePlaced = place(home, 'home');
  const awayPlaced = place(away, 'away');

  return (
    <div className="px-3 pb-5 pt-4 sm:px-5">
      <div className="relative mx-auto aspect-[5/7] w-full max-w-[560px] overflow-hidden rounded-[14px] border border-white/[0.09]">
        <PitchMarkings />

        <SideLabel team={match.away} lineup={away} kit={kits.away} align="top" />
        {awayPlaced.map((p) => (
          <Shirt key={`a-${p.player.id ?? p.player.name}`} placed={p} kit={kits.away} />
        ))}

        {homePlaced.map((p) => (
          <Shirt key={`h-${p.player.id ?? p.player.name}`} placed={p} kit={kits.home} />
        ))}
        <SideLabel team={match.home} lineup={home} kit={kits.home} align="bottom" />
      </div>

      <div className="mt-5 grid gap-5 border-t border-line pt-4 sm:grid-cols-2 sm:gap-7">
        <Bench team={match.home} lineup={home} kit={kits.home} />
        <Bench team={match.away} lineup={away} kit={kits.away} />
      </div>

      <p className="mt-4 border-t border-line pt-3.5 text-[11.5px] leading-relaxed text-faint">
        Positions are the ones the source assigns each player, not our reading of them. Shirt
        colours are the clubs&apos; own. Team sheets are shown, not priced in: judging what a
        missing player is worth needs a history of who started which match, and no free source
        carries one far enough back to test against — so the probability above does not move on
        this, and we would rather say that than invent a number for it.
      </p>
    </div>
  );
}
