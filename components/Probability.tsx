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
