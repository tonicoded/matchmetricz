import type { Prediction } from '@/lib/types';
import { pct } from './ui';

/** The five likeliest scorelines, read straight off the joint distribution. */
export function Scorelines({ prediction }: { prediction: Prediction }) {
  const max = Math.max(...prediction.topScorelines.map((s) => s.probability), 0.0001);

  return (
    <div className="flex flex-col gap-2 px-4 py-4 sm:px-5">
      {prediction.topScorelines.map((line, index) => (
        <div key={`${line.home}-${line.away}`} className="flex items-center gap-3">
          <span
            className={`w-[52px] shrink-0 font-display text-[19px] font-bold italic leading-none tabular ${
              index === 0 ? 'brand-text' : 'text-silver'
            }`}
          >
            {line.home}–{line.away}
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
            <span
              className="block h-full animate-bar-in origin-left rounded-full"
              style={{
                width: `${(line.probability / max) * 100}%`,
                background: index === 0 ? 'var(--brand-gradient)' : 'rgba(255,255,255,0.2)',
                animationDelay: `${index * 60}ms`,
              }}
            />
          </div>
          <span className="w-[42px] shrink-0 text-right text-[12px] tabular text-muted">
            {pct(line.probability, 1)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Over/under 2.5 and both teams to score. */
export function GoalMarkets({ prediction }: { prediction: Prediction }) {
  const markets = [
    { label: 'Over 2.5 goals', value: prediction.over25, counter: 'Under 2.5', counterValue: 1 - prediction.over25 },
    { label: 'Both teams score', value: prediction.btts, counter: 'No', counterValue: 1 - prediction.btts },
  ];

  return (
    <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 sm:px-5">
      {markets.map((market) => (
        <div key={market.label} className="rounded-[13px] border border-line bg-white/[0.018] p-3.5">
          {/* Label above the figure, not beside it: side by side, "Over 2.5
              goals" wrapped to three lines against the number in a column
              this narrow. */}
          <p className="eyebrow !text-[10px] leading-tight">{market.label}</p>
          <p className="stat mt-1.5 text-[26px] text-neon">{pct(market.value)}</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
            <span
              className="block h-full animate-bar-in origin-left rounded-full"
              style={{ width: `${market.value * 100}%`, background: 'var(--brand-gradient)' }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-faint">
            {market.counter} {pct(market.counterValue)}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Expected goals, stated plainly. */
export function ExpectedGoals({ prediction, homeName, awayName }: { prediction: Prediction; homeName: string; awayName: string }) {
  const rows = [
    { name: homeName, value: prediction.expectedGoals.home },
    { name: awayName, value: prediction.expectedGoals.away },
  ];
  const max = Math.max(...rows.map((r) => r.value), 1);

  return (
    <div className="flex flex-col gap-2.5 px-4 py-4 sm:px-5">
      {rows.map((row, index) => (
        <div key={row.name} className="flex items-center gap-3">
          <span className="w-[108px] shrink-0 truncate text-[12.5px] text-silver">{row.name}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
            <span
              className="block h-full animate-bar-in origin-left rounded-full"
              style={{
                width: `${(row.value / max) * 100}%`,
                background: index === 0 ? 'var(--brand-gradient)' : 'rgba(255,255,255,0.2)',
              }}
            />
          </div>
          <span className="w-[34px] shrink-0 text-right text-[12.5px] font-semibold tabular text-chalk">
            {row.value.toFixed(2)}
          </span>
        </div>
      ))}
    </div>
  );
}
