import type { Prediction } from '@/lib/types';
import { pct } from './ui';

/** The probability bar: home / draw / away as one 100% width.
 *
 *  Only the home share carries the brand gradient — the draw and away segments
 *  stay neutral, so the eye reads the shape rather than a wall of colour. */
export function ProbabilityBar({
  probabilities, homeLabel, awayLabel, size = 'md', animate = true,
}: {
  probabilities: { home: number; draw: number; away: number };
  homeLabel?: string;
  awayLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  animate?: boolean;
}) {
  const height = { sm: 'h-1.5', md: 'h-2.5', lg: 'h-3' }[size];
  const segments = [
    { key: 'home', value: probabilities.home, style: { background: 'var(--brand-gradient)' } },
    { key: 'draw', value: probabilities.draw, style: { background: 'rgba(255,255,255,0.16)' } },
    { key: 'away', value: probabilities.away, style: { background: 'rgba(255,255,255,0.07)' } },
  ];

  return (
    <div>
      {(homeLabel || awayLabel) && (
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[11.5px]">
          <span className="truncate font-medium text-silver">{homeLabel}</span>
          <span className="shrink-0 text-faint">Draw {pct(probabilities.draw)}</span>
          <span className="truncate text-right font-medium text-silver">{awayLabel}</span>
        </div>
      )}
      <div
        className={`flex ${height} w-full overflow-hidden rounded-full bg-white/[0.04]`}
        role="img"
        aria-label={`Home ${pct(probabilities.home)}, draw ${pct(probabilities.draw)}, away ${pct(probabilities.away)}`}
      >
        {segments.map((segment, index) => (
          <span
            key={segment.key}
            className={`block origin-left ${animate ? 'animate-bar-in' : ''}`}
            style={{
              width: `${Math.max(0, segment.value) * 100}%`,
              animationDelay: `${index * 70}ms`,
              ...segment.style,
            }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex items-baseline justify-between text-[13px] font-semibold tabular">
        <span className="text-neon">{pct(probabilities.home)}</span>
        <span className="text-muted">{pct(probabilities.draw)}</span>
        <span className="text-silver">{pct(probabilities.away)}</span>
      </div>
    </div>
  );
}

/** The three-way readout used on the match page. */
export function OutcomeTriple({
  prediction, homeName, awayName,
}: { prediction: Prediction; homeName: string; awayName: string }) {
  const rows = [
    { label: `${homeName} win`, value: prediction.probabilities.home, accent: true },
    { label: 'Draw', value: prediction.probabilities.draw, accent: false },
    { label: `${awayName} win`, value: prediction.probabilities.away, accent: false },
  ];
  const best = Math.max(...rows.map((r) => r.value));

  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {rows.map((row) => {
        const leading = row.value === best;
        return (
          <div
            key={row.label}
            className={`rounded-[13px] border px-3.5 py-3 transition-colors ${
              leading ? 'border-neon/35 bg-neon/[0.07]' : 'border-line bg-white/[0.02]'
            }`}
          >
            <p className="truncate text-[11.5px] font-medium text-muted">{row.label}</p>
            <p
              className={`mt-0.5 font-display text-[28px] font-extrabold italic leading-none tabular ${
                leading ? 'brand-text' : 'text-silver'
              }`}
            >
              {pct(row.value)}
            </p>
          </div>
        );
      })}
    </div>
  );
}

/** Model probability against the margin-free market price. */
export function MarketCompare({ prediction }: { prediction: Prediction }) {
  const implied = prediction.market?.implied;
  if (!implied || !prediction.edge) return null;

  const rows = [
    { label: 'Home', model: prediction.probabilities.home, market: implied.home, edge: prediction.edge.home },
    { label: 'Draw', model: prediction.probabilities.draw, market: implied.draw, edge: prediction.edge.draw },
    { label: 'Away', model: prediction.probabilities.away, market: implied.away, edge: prediction.edge.away },
  ];

  return (
    <div className="overflow-hidden rounded-[13px] border border-line">
      <table className="w-full text-[12.5px]">
        <thead>
          <tr className="bg-white/[0.025] text-[11px] uppercase tracking-wide text-faint">
            <th className="px-3.5 py-2 text-left font-medium">Outcome</th>
            <th className="px-3.5 py-2 text-right font-medium">Model</th>
            <th className="px-3.5 py-2 text-right font-medium">Market</th>
            <th className="px-3.5 py-2 text-right font-medium">Difference</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-line">
              <td className="px-3.5 py-2.5 text-silver">{row.label}</td>
              <td className="px-3.5 py-2.5 text-right tabular text-chalk">{pct(row.model, 1)}</td>
              <td className="px-3.5 py-2.5 text-right tabular text-muted">{pct(row.market, 1)}</td>
              <td
                className={`px-3.5 py-2.5 text-right tabular font-medium ${
                  row.edge > 0.02 ? 'text-neon' : row.edge < -0.02 ? 'text-loss' : 'text-muted'
                }`}
              >
                {row.edge > 0 ? '+' : ''}
                {(row.edge * 100).toFixed(1)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line bg-white/[0.015] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-faint">
        Market shown is {prediction.market?.source} with the bookmaker margin removed
        {prediction.market?.overround ? ` (overround ${((prediction.market.overround - 1) * 100).toFixed(1)}%)` : ''}.
        A difference is not a tip — the closing line is usually the sharper number.
      </p>
    </div>
  );
}

/** Ring colours by rank: leader, runner-up, outsider. */
const RING_STROKES = ['var(--neon)', 'rgba(255,255,255,0.30)', 'rgba(255,255,255,0.11)'];

/** The probability donut.
 *
 *  Three arcs on one ring, drawn with `stroke-dasharray` so the segment
 *  lengths are the probabilities themselves — no layout maths, and it scales
 *  to any size. A 2° gap sits between arcs: without it the neon bleeds into
 *  the grey and the ring reads as one blurred band. The leader is named in
 *  the hole, because a ring with no number in it is decoration.
 */
export function ProbabilityRing({
  probabilities,
  homeName,
  awayName,
  size = 168,
  thickness = 15,
}: {
  probabilities: { home: number; draw: number; away: number };
  homeName: string;
  awayName: string;
  size?: number;
  thickness?: number;
}) {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = circumference * (2 / 360);

  // Colour by rank, not by side. Painting the home team neon regardless meant
  // a ring whose hole read "Athletic win" while Athletic's arc was the
  // faintest thing on it — the two halves of the same chart disagreeing.
  const order = [
    { key: 'home', label: homeName, value: probabilities.home },
    { key: 'draw', label: 'Draw', value: probabilities.draw },
    { key: 'away', label: awayName, value: probabilities.away },
  ];
  const ranked = [...order].sort((a, b) => b.value - a.value);
  const strokeFor = (key: string) => {
    const rank = ranked.findIndex((entry) => entry.key === key);
    return RING_STROKES[rank] ?? RING_STROKES[2];
  };
  const arcs = order.map((entry) => ({ ...entry, stroke: strokeFor(entry.key) }));
  const leader = ranked[0];

  let offset = 0;
  const segments = arcs.map((arc) => {
    const length = Math.max(0, arc.value) * circumference;
    const segment = { ...arc, length: Math.max(0, length - gap), dashOffset: -offset };
    offset += length;
    return segment;
  });

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`${homeName} ${pct(probabilities.home)}, draw ${pct(probabilities.draw)}, ${awayName} ${pct(probabilities.away)}`}
        /* Start at twelve o'clock and run clockwise, the way a clock face and
           every other progress ring people have seen does. */
        style={{ transform: 'rotate(-90deg)' }}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.04)"
          strokeWidth={thickness}
        />
        {segments.map((segment) => (
          <circle
            key={segment.key}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={segment.stroke}
            strokeWidth={thickness}
            strokeLinecap="butt"
            strokeDasharray={`${segment.length} ${circumference - segment.length}`}
            strokeDashoffset={segment.dashOffset}
          />
        ))}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
        <p className="stat text-[30px] text-chalk">{pct(leader.value)}</p>
        <p className="mt-1.5 line-clamp-2 text-[11px] font-medium leading-tight text-muted">
          {leader.key === 'draw' ? 'Draw' : `${leader.label} win`}
        </p>
      </div>
    </div>
  );
}

/** Ring legend: the three outcomes with their swatches, stacked. */
export function RingLegend({
  probabilities,
  homeName,
  awayName,
}: {
  probabilities: { home: number; draw: number; away: number };
  homeName: string;
  awayName: string;
}) {
  const entries = [
    { key: 'home', label: homeName, value: probabilities.home },
    { key: 'draw', label: 'Draw', value: probabilities.draw },
    { key: 'away', label: awayName, value: probabilities.away },
  ];
  const ranked = [...entries].sort((a, b) => b.value - a.value);
  // Same rank-to-colour mapping as the ring, or the legend lies about it.
  const rows = entries.map((entry) => ({
    ...entry,
    swatch: RING_STROKES[ranked.findIndex((e) => e.key === entry.key)] ?? RING_STROKES[2],
  }));
  return (
    <dl className="flex min-w-0 flex-1 flex-col gap-2.5">
      {rows.map((row) => (
        <div key={row.key} className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
            style={{ background: row.swatch }}
          />
          <dt className="min-w-0 flex-1 truncate text-[13px] font-medium text-silver">{row.key === 'draw' ? 'Draw' : row.label}</dt>
          <dd className="shrink-0 text-[14px] font-semibold tabular text-chalk">{pct(row.value, 1)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The in-play panel.
 *
 *  Shown only while a match is being played. The headline figure is the model
 *  conditioned on the score and the clock; the arrow beside it is how far that
 *  has moved from the call made before kick-off, which is the number the
 *  track record grades. */
export function LivePanel({
  prediction,
  homeName,
  awayName,
}: {
  prediction: Prediction;
  homeName: string;
  awayName: string;
}) {
  const live = prediction.live;
  if (!live) return null;

  const rows = [
    { key: 'home', label: homeName, value: live.probabilities.home, swing: live.swing.home },
    { key: 'draw', label: 'Draw', value: live.probabilities.draw, swing: live.swing.draw },
    { key: 'away', label: awayName, value: live.probabilities.away, swing: live.swing.away },
  ];
  const leader = rows.reduce((a, b) => (b.value > a.value ? b : a));
  const reds = live.redCards.home + live.redCards.away;

  return (
    <div className="px-5 pb-5 pt-4">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-7">
        <ProbabilityRing
          probabilities={live.probabilities}
          homeName={homeName}
          awayName={awayName}
        />

        <dl className="flex min-w-0 flex-1 flex-col gap-2.5">
          {rows.map((row) => {
            const leading = row.key === leader.key;
            const moved = Math.abs(row.swing) >= 0.005;
            return (
              <div key={row.key} className="flex items-center gap-2.5">
                <span
                  aria-hidden
                  className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                  style={{
                    background: leading ? 'var(--neon)' : 'rgba(255,255,255,0.18)',
                  }}
                />
                <dt className="min-w-0 flex-1 truncate text-[13px] font-medium text-silver">
                  {row.label}
                </dt>
                <dd className="shrink-0 text-[14px] font-semibold tabular text-chalk">
                  {pct(row.value, 1)}
                </dd>
                <dd
                  className={`w-[62px] shrink-0 text-right text-[11.5px] tabular ${
                    !moved ? 'text-faint' : row.swing > 0 ? 'text-neon' : 'text-loss'
                  }`}
                  title="Movement since kick-off"
                >
                  {moved ? `${row.swing > 0 ? '+' : ''}${(row.swing * 100).toFixed(1)}` : '—'}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
        <div className="min-w-0">
          <p className="eyebrow truncate !text-[10px]">Minutes left</p>
          <p className="mt-1 tabular text-[14.5px] font-semibold text-chalk">{live.minutesLeft}</p>
        </div>
        <div className="min-w-0">
          <p className="eyebrow truncate !text-[10px]">Expected final</p>
          <p className="mt-1 tabular text-[14.5px] font-semibold text-chalk">
            {live.expectedFinal.home.toFixed(1)}&ndash;{live.expectedFinal.away.toFixed(1)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="eyebrow truncate !text-[10px]">Goals still expected</p>
          <p className="mt-1 tabular text-[14.5px] font-semibold text-chalk">
            {(live.remainingGoals.home + live.remainingGoals.away).toFixed(2)}
          </p>
        </div>
      </div>

      <p className="mt-3.5 text-[11.5px] leading-relaxed text-faint">
        Conditioned on the score and the clock, not refitted — the remaining goals are the same
        model&rsquo;s rates over the minutes that are left.
        {reds > 0 && ' A dismissal is priced in: ten men score 0.70× and concede 1.30× as often.'}{' '}
        The figures the track record grades are the pre-match ones, above.
      </p>
    </div>
  );
}
