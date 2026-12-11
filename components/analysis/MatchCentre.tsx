/** The live / full-time match centre. Server component, plain SVG. */

import type { Match } from '@/lib/types';
import type { MatchCentre as Centre, MatchEvent, StatLine } from '@/lib/providers/espn-centre';
import type { MatchFlow } from '@/lib/model/matchflow';
import { Crest } from '../ui';
import { Hint } from './parts';
import { alpha, drawFill, type Tones } from './tone';

const pc = (v: number) => `${Math.round(v * 100)}%`;
const f2 = (v: number) => v.toFixed(2);

type Names = { home: string; away: string };

/* ------------------------------------------------------------ the verdict */

export function DeservedCard({
  match,
  flow,
  tones,
}: {
  match: Match;
  flow: MatchFlow;
  tones: Tones;
}) {
  const names = { home: match.home.shortName, away: match.away.shortName };
  const score = match.score ?? { home: 0, away: 0 };
  const d = flow.deserved;
  const actual = score.home > score.away ? 'home' : score.home < score.away ? 'away' : 'draw';
  const chanceOfActual = d[actual];
  const favoured = d.home >= d.away ? 'home' : 'away';
  const live = !flow.finished;

  let headline: string;
  if (flow.shots.length < 3) headline = live ? 'Too early to read the chances' : 'Too few shots to judge';
  else if (live) {
    headline =
      Math.abs(flow.xg.home - flow.xg.away) < 0.3
        ? 'Even on chances so far'
        : `${names[favoured]} creating the better chances`;
  } else if (chanceOfActual >= 0.55) headline = actual === 'draw' ? 'A fair draw' : `${names[actual as 'home' | 'away']} deserved it`;
  else if (chanceOfActual >= 0.3) headline = actual === 'draw' ? 'A draw the chances allowed' : `A fair enough ${names[actual as 'home' | 'away']} win`;
  else
    headline =
      actual === 'draw'
        ? `${names[favoured]} should have won it`
        : `${names[actual as 'home' | 'away']} got away with one`;

  const segments = [
    { key: 'home' as const, value: d.home, color: tones.home, label: `${names.home} win` },
    { key: 'draw' as const, value: d.draw, color: 'draw', label: 'Draw' },
    { key: 'away' as const, value: d.away, color: tones.away, label: `${names.away} win` },
  ];

  return (
    <div className="card rim-neon relative overflow-hidden">
      <span aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full blur-3xl" style={{ background: alpha(tones.home, 0.18) }} />
      <span aria-hidden className="pointer-events-none absolute -right-24 -bottom-24 h-64 w-64 rounded-full blur-3xl" style={{ background: alpha(tones.away, 0.18) }} />
      <div className="relative grid grid-cols-1 gap-6 px-5 py-6 sm:px-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center [&>*]:min-w-0">
        <div>
          <p className="section-kicker">
            <b>{live ? 'So far' : 'Deserved result?'}</b>
          </p>
          <p className="display mt-2 text-[28px] text-chalk sm:text-[34px]">{headline}</p>
          <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
            <Side crest={match.home.crest} name={names.home} goals={score.home} xg={flow.xg.home} tone={tones.home} />
            <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">xG</span>
            <Side crest={match.away.crest} name={names.away} goals={score.away} xg={flow.xg.away} tone={tones.away} right />
          </div>
        </div>
        <div>
          <p className="mb-2.5 flex items-center gap-1.5 text-[12.5px] font-medium text-silver">
            Replaying {live ? 'the chances so far' : "this match's chances"} 10,000 times
            <Hint>
              Every shot is given its chance of going in (its xG), and the match is replayed from those chances alone.
              It says how often each result would come out of the chances both sides actually made, ignoring the
              finishing and the goalkeeping on the day.
            </Hint>
          </p>
          <div className="flex h-[44px] w-full gap-[3px]">
            {segments.map((s, i) => (
              <div
                key={s.key}
                className="relative min-w-[6px] origin-left animate-bar-in"
                style={{
                  width: `${s.value * 100}%`,
                  background: s.color === 'draw' ? drawFill(0.2) : `linear-gradient(180deg, ${s.color}, ${alpha(s.color, 0.75)})`,
                  borderRadius: i === 0 ? '12px 4px 4px 12px' : i === 2 ? '4px 12px 12px 4px' : '4px',
                  boxShadow: !live && s.key === actual ? '0 0 0 2px #f5f7f5' : undefined,
                }}
              >
                {s.value >= 0.12 && (
                  <span className={`absolute inset-0 flex items-center px-3 text-[16px] font-bold tabular text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.5)] ${i === 1 ? 'justify-center' : i === 2 ? 'justify-end' : ''}`}>
                    {pc(s.value)}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-3 text-[11.5px] text-muted">
            {segments.map((s, i) => (
              <span key={s.key} className={i === 1 ? 'text-center' : i === 2 ? 'text-right' : ''}>
                {s.label}
                {!live && s.key === actual && <span className="ml-1 font-semibold text-chalk">· happened</span>}
              </span>
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2">
            {[
              { k: 'Shots', h: flow.shots.filter((s) => s.side === 'home').length, a: flow.shots.filter((s) => s.side === 'away').length },
              { k: 'Big chances', h: flow.bigChances.home, a: flow.bigChances.away },
              { k: 'xPts', h: flow.xpts.home.toFixed(1), a: flow.xpts.away.toFixed(1) },
            ].map((r) => (
              <div key={r.k} className="min-w-0 rounded-[12px] border border-white/[0.07] bg-black/20 px-2 py-2 text-center sm:px-3">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.07em] text-faint">{r.k}</dt>
                <dd className="mt-0.5 text-[14px] font-semibold tabular text-chalk">
                  {r.h} <span className="text-faint">–</span> {r.a}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}

function Side({ crest, name, goals, xg, tone, right = false }: { crest?: string; name: string; goals: number; xg: number; tone: string; right?: boolean }) {
  return (
    <div className={`flex items-center gap-3 ${right ? 'flex-row-reverse text-right' : ''}`}>
      <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-white/10 bg-black/30 sm:flex">
        <Crest src={crest} alt={name} size={30} />
      </span>
      <div className="min-w-0">
        <p className="stat text-[30px] leading-none text-chalk sm:text-[34px]">{f2(xg)}</p>
        <p className="mt-1 truncate text-[12px] text-muted">
          <span className="font-semibold" style={{ color: tone }}>{goals}</span> scored · {name}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------ win probability */

const W = 1000;

function x(minute: number, end: number) {
  return (minute / end) * W;
}

function minuteTicks(end: number) {
  const ticks = [0, 15, 30, 45, 60, 75, 90].filter((t) => t <= end);
  if (end > 92) ticks.push(Math.round(end));
  return ticks;
}

function GoalMarkers({ events, end, height, tones }: { events: MatchEvent[]; end: number; height: number; tones: Tones }) {
  return (
    <>
      {events
        .filter((e) => e.score || e.kind === 'red')
        .map((e, i) => (
          <g key={i}>
            <line x1={x(e.minute, end)} x2={x(e.minute, end)} y1={0} y2={height} stroke={e.kind === 'red' ? '#E8707B' : '#ffffff'} strokeOpacity={0.55} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
            <rect x={x(e.minute, end) - 3} y={0} width={6} height={6} rx={3} fill={e.kind === 'red' ? '#E8707B' : e.side ? tones[e.side] : '#fff'} />
          </g>
        ))}
    </>
  );
}

export function WinProbabilityChart({ match, flow, events, tones }: { match: Match; flow: MatchFlow; events: MatchEvent[]; tones: Tones }) {
  const H = 260;
  const end = flow.end;
  const pts = flow.winProbability;
  const top = (p: { home: number; draw: number }) => (1 - p.home) * H;
  const mid = (p: { home: number; draw: number }) => (1 - p.home - p.draw) * H;
  const homeArea = `M0,${H} ` + pts.map((p) => `L${x(p.minute, end)},${top(p.probabilities)}`).join(' ') + ` L${x(pts[pts.length - 1].minute, end)},${H} Z`;
  const drawArea =
    `M${x(pts[0].minute, end)},${top(pts[0].probabilities)} ` +
    pts.map((p) => `L${x(p.minute, end)},${top(p.probabilities)}`).join(' ') +
    ' ' +
    [...pts].reverse().map((p) => `L${x(p.minute, end)},${mid(p.probabilities)}`).join(' ') +
    ' Z';
  const awayArea = `M0,0 ` + pts.map((p) => `L${x(p.minute, end)},${mid(p.probabilities)}`).join(' ') + ` L${x(pts[pts.length - 1].minute, end)},0 Z`;
  const last = pts[pts.length - 1].probabilities;
  const first = pts[0].probabilities;

  return (
    <ChartCard
      title="Win probability"
      hint="The in-play model at every minute, told the score and the red cards as they stood then. It starts from the pre-match prediction and moves with every goal and dismissal."
      legend={[
        { label: match.home.shortName, color: tones.home },
        { label: 'Draw', color: 'rgba(255,255,255,0.35)' },
        { label: match.away.shortName, color: tones.away },
      ]}
      footer={
        <span>
          Kick-off {pc(first.home)} / {pc(first.draw)} / {pc(first.away)} → {flow.finished ? 'full time' : 'now'} {pc(last.home)} / {pc(last.draw)} / {pc(last.away)}
        </span>
      }
      end={end}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[220px] w-full sm:h-[260px]" role="img" aria-label="Win probability over the match">
        <defs>
          <pattern id="wp-draw" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="rgba(255,255,255,0.08)" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,0.16)" strokeWidth="3" />
          </pattern>
        </defs>
        <path d={awayArea} fill={alpha(tones.away, 0.55)} />
        <path d={drawArea} fill="url(#wp-draw)" />
        <path d={homeArea} fill={alpha(tones.home, 0.55)} />
        <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="#fff" strokeOpacity={0.12} vectorEffect="non-scaling-stroke" />
        <line x1={x(45, end)} x2={x(45, end)} y1={0} y2={H} stroke="#fff" strokeOpacity={0.12} vectorEffect="non-scaling-stroke" />
        <GoalMarkers events={events} end={end} height={H} tones={tones} />
      </svg>
    </ChartCard>
  );
}

/* --------------------------------------------------------------- xG race */

export function XgRaceChart({ match, flow, tones }: { match: Match; flow: MatchFlow; tones: Tones }) {
  const H = 220;
  const end = flow.end;
  const peak = Math.max(1, flow.xg.home, flow.xg.away) * 1.12;
  const y = (v: number) => H - (v / peak) * H;
  const line = (side: 'home' | 'away') => {
    let d = `M0,${H}`;
    let prev = 0;
    for (const step of flow.xgRace.slice(1)) {
      d += ` L${x(step.minute, end)},${y(prev)} L${x(step.minute, end)},${y(step[side])}`;
      prev = step[side];
    }
    d += ` L${W},${y(prev)}`;
    return d;
  };
  return (
    <ChartCard
      title="xG race"
      hint="Running total of expected goals. Each step is a shot, as tall as its chance of going in. A ringed dot is a goal."
      legend={[
        { label: `${match.home.shortName} ${f2(flow.xg.home)}`, color: tones.home },
        { label: `${match.away.shortName} ${f2(flow.xg.away)}`, color: tones.away },
      ]}
      end={end}
    >
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[200px] w-full sm:h-[220px]" role="img" aria-label="Cumulative expected goals">
          {[0.25, 0.5, 0.75].map((t) => (
            <line key={t} x1={0} x2={W} y1={H * t} y2={H * t} stroke="#fff" strokeOpacity={0.06} vectorEffect="non-scaling-stroke" />
          ))}
          <path d={line('away')} fill="none" stroke={tones.away} strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          <path d={line('home')} fill="none" stroke={tones.home} strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        {/* Goals as HTML dots so they stay round on a stretched chart. */}
        {flow.xgRace.slice(1).map((step, i) => {
          const shot = flow.shots[i];
          if (shot?.outcome !== 'goal') return null;
          return (
            <span
              key={i}
              title={`${shot.clock} ${shot.player} · xG ${f2(shot.xg)}`}
              className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
              style={{ left: `${(step.minute / end) * 100}%`, top: `${(y(step[shot.side]) / H) * 100}%`, background: tones[shot.side] }}
            />
          );
        })}
      </div>
    </ChartCard>
  );
}

/* --------------------------------------------------------------- momentum */

export function MomentumChart({ match, flow, tones }: { match: Match; flow: MatchFlow; tones: Tones }) {
  const H = 160;
  const end = flow.end;
  const peak = Math.max(1, ...flow.momentum.map(Math.abs));
  const n = flow.momentum.length;
  const bw = W / n;
  return (
    <ChartCard
      title="Momentum"
      hint="Pressure minute by minute, built from shots (weighted by how good the chance was) and corners, and allowed to fade over the following minutes. Above the line is the home side, below is the away side."
      legend={[
        { label: match.home.shortName, color: tones.home },
        { label: match.away.shortName, color: tones.away },
      ]}
      end={end}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[140px] w-full sm:h-[160px]" role="img" aria-label="Attacking momentum">
        {flow.momentum.map((v, i) => {
          const h = (Math.abs(v) / peak) * (H / 2 - 4);
          return (
            <rect
              key={i}
              x={i * bw + bw * 0.1}
              width={bw * 0.8}
              y={v >= 0 ? H / 2 - h : H / 2}
              height={Math.max(0.5, h)}
              fill={v >= 0 ? tones.home : tones.away}
              opacity={0.35 + 0.65 * (Math.abs(v) / peak)}
            />
          );
        })}
        <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="#fff" strokeOpacity={0.3} vectorEffect="non-scaling-stroke" />
        <line x1={x(45, end)} x2={x(45, end)} y1={0} y2={H} stroke="#fff" strokeOpacity={0.12} vectorEffect="non-scaling-stroke" />
      </svg>
    </ChartCard>
  );
}

function ChartCard({
  title,
  hint,
  legend,
  footer,
  end,
  children,
}: {
  title: string;
  hint: string;
  legend: { label: string; color: string }[];
  footer?: React.ReactNode;
  end: number;
  children: React.ReactNode;
}) {
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 sm:px-6">
        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-chalk">
          {title}
          <Hint>{hint}</Hint>
        </p>
        <span className="flex flex-wrap gap-3 text-[11.5px] text-muted">
          {legend.map((l) => (
            <span key={l.label} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: l.color }} />
              {l.label}
            </span>
          ))}
        </span>
      </div>
      <div className="px-5 pb-2 pt-4 sm:px-6">
        {children}
        <div className="relative mt-1.5 h-4 text-[10.5px] tabular text-faint">
          {minuteTicks(end).map((t) => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: `${(t / end) * 100}%` }}>
              {t}&prime;
            </span>
          ))}
        </div>
      </div>
      {footer && <p className="border-t border-line bg-black/20 px-5 py-2.5 text-[11.5px] tabular text-faint sm:px-6">{footer}</p>}
    </div>
  );
}

/* --------------------------------------------------------------- shot map */

export function ShotMap({ match, flow, tones }: { match: Match; flow: MatchFlow; tones: Tones }) {
  // Pitch 105 x 68; home attacks right, away attacks left.
  const L = 105;
  const Wd = 68;
  const toPitch = (s: { x: number; y: number; side: 'home' | 'away' }) => {
    const px = (s.x / 100) * L;
    const py = (s.y / 100) * Wd;
    return s.side === 'home' ? { cx: px, cy: py } : { cx: L - px, cy: Wd - py };
  };
  const line = { stroke: 'rgba(255,255,255,0.22)', strokeWidth: 0.35, fill: 'none' };
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 sm:px-6">
        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-chalk">
          Shot map
          <Hint>
            Every shot from where it was struck. The bigger the circle, the better the chance (xG). Filled with a white
            ring: goal. Solid: on target. Hollow: off target or blocked.
          </Hint>
        </p>
        <span className="flex gap-3 text-[11.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: tones.home }} />
            {match.home.shortName} →
          </span>
          <span className="flex items-center gap-1.5">
            ← {match.away.shortName}
            <span className="h-2 w-2 rounded-full" style={{ background: tones.away }} />
          </span>
        </span>
      </div>
      <div className="px-3 pb-4 pt-3 sm:px-5">
        <svg viewBox={`-5 -5 ${L + 10} ${Wd + 10}`} className="mx-auto w-full max-w-[920px] rounded-[14px]" role="img" aria-label="Shot map">
          <defs>
            <linearGradient id="turf" x1="0" x2="1">
              {Array.from({ length: 10 }, (_, i) => (
                <stop key={i} offset={`${i * 10}%`} stopColor={i % 2 ? '#0f1a13' : '#121f16'} />
              ))}
            </linearGradient>
          </defs>
          <rect x={-5} y={-5} width={L + 10} height={Wd + 10} rx={3} fill="url(#turf)" />
          <rect x={0} y={0} width={L} height={Wd} {...line} />
          <line x1={L / 2} x2={L / 2} y1={0} y2={Wd} {...line} />
          <circle cx={L / 2} cy={Wd / 2} r={9.15} {...line} />
          {[0, L].map((gx) => {
            const dir = gx === 0 ? 1 : -1;
            return (
              <g key={gx}>
                <rect x={gx === 0 ? 0 : L - 16.5} y={Wd / 2 - 20.16} width={16.5} height={40.32} {...line} />
                <rect x={gx === 0 ? 0 : L - 5.5} y={Wd / 2 - 9.16} width={5.5} height={18.32} {...line} />
                <circle cx={gx + dir * 11} cy={Wd / 2} r={0.4} fill="rgba(255,255,255,0.35)" />
                <rect x={gx === 0 ? -1.6 : L} y={Wd / 2 - 3.66} width={1.6} height={7.32} fill="rgba(255,255,255,0.35)" />
              </g>
            );
          })}
          {[...flow.shots]
            .sort((a, b) => b.xg - a.xg)
            .map((s, i) => {
              const { cx, cy } = toPitch(s);
              const r = 0.9 + Math.sqrt(s.xg) * 3.6;
              const tone = tones[s.side];
              const goal = s.outcome === 'goal';
              const onTarget = s.outcome === 'saved';
              return (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={goal || onTarget ? tone : alpha(tone, 0.12)}
                  fillOpacity={goal ? 1 : onTarget ? 0.75 : 1}
                  stroke={goal ? '#ffffff' : tone}
                  strokeWidth={goal ? 0.6 : 0.35}
                >
                  <title>{`${s.clock} ${s.player || ''} · ${s.outcome}${s.body === 'head' ? ', header' : ''}${s.situation !== 'open' ? `, ${s.situation}` : ''} · xG ${f2(s.xg)}`}</title>
                </circle>
              );
            })}
        </svg>
        <p className="mt-2 px-1 text-[11px] leading-relaxed text-faint">
          xG per shot from our own model, fitted on every shot of this season across seven competitions by distance,
          angle, body part and how the chance came about.
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------- timeline & stats */

const ICON: Record<string, string> = {
  goal: '⚽',
  'penalty-goal': '⚽',
  'own-goal': '⚽',
  yellow: '🟨',
  red: '🟥',
  sub: '⇄',
};

export function Timeline({ match, centre }: { match: Match; centre: Centre }) {
  const events = centre.events.filter((e) => e.kind in ICON && e.side);
  if (!events.length) return null;
  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-line px-5 py-3.5 text-[12.5px] font-semibold text-chalk sm:px-6">
        <span className="flex items-center gap-2"><Crest src={match.home.crest} alt={match.home.shortName} size={18} />{match.home.shortName}</span>
        <span className="text-[11px] uppercase tracking-[0.12em] text-faint">Timeline</span>
        <span className="flex flex-row-reverse items-center gap-2 text-right"><Crest src={match.away.crest} alt={match.away.shortName} size={18} />{match.away.shortName}</span>
      </div>
      <ol className="relative px-3 py-3 sm:px-5">
        <span aria-hidden className="absolute bottom-3 left-1/2 top-3 w-px -translate-x-1/2 bg-white/10" />
        {events.map((e, i) => {
          const goal = e.score !== undefined;
          const body = (
            <div className={`min-w-0 rounded-[12px] px-3 py-2 ${goal ? 'bg-white/[0.07]' : ''}`}>
              <p className={`truncate text-[13px] ${goal ? 'font-semibold text-chalk' : 'text-silver'}`}>
                {e.kind === 'sub' ? (
                  <>
                    <span className="text-neon">↑</span> {e.players[0] ?? ''}
                  </>
                ) : (
                  e.players[0] ?? e.text
                )}
                {e.kind === 'own-goal' && ' (og)'}
                {e.kind === 'penalty-goal' && ' (pen)'}
              </p>
              {goal && e.players[1] && e.kind === 'goal' && <p className="truncate text-[11px] text-faint">Assist {e.players[1]}</p>}
              {e.kind === 'sub' && e.players[1] && (
                <p className="truncate text-[11px] text-faint">
                  <span className="text-loss">↓</span> {e.players[1]}
                </p>
              )}
            </div>
          );
          return (
            <li key={i} className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1">
              <div className="flex justify-end text-right">{e.side === 'home' ? body : null}</div>
              <span className={`relative z-10 flex h-8 min-w-[46px] items-center justify-center gap-1 rounded-full border px-2 text-[11px] font-semibold tabular ${goal ? 'border-white/40 bg-[#1b241e] text-chalk' : 'border-white/10 bg-[#121814] text-muted'}`}>
                <span aria-hidden>{ICON[e.kind]}</span>
                {e.clock}
              </span>
              <div>{e.side === 'away' ? body : null}</div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function TeamStats({ match, stats, tones }: { match: Match; stats: StatLine[]; tones: Tones }) {
  if (!stats.length) return null;
  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-line px-5 py-3.5 text-[12.5px] font-semibold text-chalk sm:px-6">
        <span>{match.home.shortName}</span>
        <span className="text-[11px] uppercase tracking-[0.12em] text-faint">Team stats</span>
        <span className="text-right">{match.away.shortName}</span>
      </div>
      <ul className="px-5 py-2 sm:px-6">
        {stats.map((s) => {
          const total = s.home + s.away;
          const share = total > 0 ? s.home / total : 0.5;
          const fmt = (v: number) => (s.percent ? `${Math.round(v)}%` : String(Math.round(v)));
          const lowerBetter = s.key === 'foulsCommitted' || s.key === 'yellowCards' || s.key === 'redCards' || s.key === 'offsides';
          const homeLeads = lowerBetter ? s.home < s.away : s.home > s.away;
          const awayLeads = lowerBetter ? s.away < s.home : s.away > s.home;
          return (
            <li key={s.key} className="border-b border-white/[0.05] py-2.5 last:border-0">
              <div className="mb-1.5 grid grid-cols-[1fr_auto_1fr] items-baseline gap-3 text-[13px]">
                <span className={`tabular ${homeLeads ? 'font-semibold text-chalk' : 'text-muted'}`}>{fmt(s.home)}</span>
                <span className="text-center text-[12px] text-silver">{s.label}</span>
                <span className={`text-right tabular ${awayLeads ? 'font-semibold text-chalk' : 'text-muted'}`}>{fmt(s.away)}</span>
              </div>
              <div className="flex h-[6px] gap-[3px]">
                <span className="rounded-l-full" style={{ width: `${share * 100}%`, background: homeLeads ? tones.home : alpha(tones.home, 0.3) }} />
                <span className="rounded-r-full" style={{ width: `${(1 - share) * 100}%`, background: awayLeads ? tones.away : alpha(tones.away, 0.3) }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
