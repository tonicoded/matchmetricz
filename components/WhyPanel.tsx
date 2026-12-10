import type { PredictionFactor } from '@/lib/types';

/** "Why this prediction".
 *
 *  Each factor's weight is measured, not asserted: the engine recomputes the
 *  whole model with that one input removed and reports the difference. A bar
 *  here is therefore the real share of the movement, and the direction arrow
 *  is the real sign. */
export function WhyPanel({ factors, homeName, awayName }: { factors: PredictionFactor[]; homeName: string; awayName: string }) {
  const [base, ...rest] = factors;

  return (
    <div className="flex flex-col">
      {base && (
        <div className="border-b border-line px-4 py-3.5 sm:px-5">
          <p className="text-[12.5px] font-semibold text-chalk">{base.label}</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{base.detail}</p>
        </div>
      )}

      {rest.length === 0 ? (
        <p className="px-4 py-4 text-[12.5px] text-muted sm:px-5">
          Nothing else separates these two: form, strength and history all point the same way as the
          base model.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {rest.map((factor) => {
            const towardsHome = factor.impact > 0;
            const beneficiary = towardsHome ? homeName : awayName;
            return (
              <li key={factor.key} className="px-4 py-3.5 sm:px-5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[12.5px] font-semibold text-chalk">{factor.label}</p>
                  <p
                    className={`shrink-0 text-[11.5px] font-semibold tabular ${
                      towardsHome ? 'text-neon' : 'text-silver'
                    }`}
                  >
                    {towardsHome ? '+' : ''}
                    {(factor.impact * 100).toFixed(1)} pts
                  </p>
                </div>

                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{factor.detail}</p>

                {/* A diverging bar: it grows left for the home side and right
                    for the visitors, from a centre line. The previous version
                    grew left-to-right either way and used colour to say which
                    club it helped, which meant five green bars down the page
                    and one more job for a colour that is supposed to mean
                    "the model's pick". Direction carries it for free. */}
                <div className="mt-2.5 flex items-center gap-2.5">
                  <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                    <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-white/20" />
                    <span
                      className="absolute inset-y-0 rounded-full bg-silver/55"
                      style={{
                        width: `${Math.min(50, factor.weight * 50)}%`,
                        ...(towardsHome ? { right: '50%' } : { left: '50%' }),
                      }}
                    />
                  </div>
                  <span className="shrink-0 text-[11px] text-faint">
                    {(factor.weight * 100).toFixed(0)}% of the shift, towards{' '}
                    <span className="text-muted">{beneficiary}</span>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="border-t border-line bg-white/[0.012] px-4 py-3 text-[11.5px] leading-relaxed text-faint sm:px-5">
        Weights are measured by ablation: the model is recomputed without each input and the
        difference is what you see. They are not fixed labels.
      </p>
    </div>
  );
}
