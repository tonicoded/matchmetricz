'use client';

import { useState } from 'react';
import { IconCrown } from './icons';
import type { Plan } from '@/lib/billing/plans';

/** The subscription screen.
 *
 *  Structured exactly like a live Stripe paywall — plan catalogue from the
 *  server, a checkout POST, an error surface — but no key is configured, so
 *  the button reports that plainly instead of pretending. Nothing is charged
 *  and no card field exists anywhere in this app. */
export function Paywall({
  plans, features, connected,
}: {
  plans: Omit<Plan, 'stripePriceId'>[];
  features: { title: string; detail: string; free: boolean }[];
  connected: boolean;
}) {
  const [selected, setSelected] = useState(plans[0]?.id ?? 'yearly');
  const [state, setState] = useState<'idle' | 'working' | 'unavailable'>('idle');

  async function startCheckout() {
    setState('working');
    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ plan: selected }),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok && typeof payload.url === 'string') {
        window.location.assign(payload.url);
        return;
      }
      setState('unavailable');
    } catch {
      setState('unavailable');
    }
  }

  const free = features.filter((f) => f.free);
  const paid = features.filter((f) => !f.free);

  return (
    <div className="flex flex-col gap-5">
      {!connected && (
        <div className="rounded-xl border border-line bg-white/[0.02] px-4 py-3.5">
          <p className="text-[12.5px] leading-relaxed text-muted">
            <span className="font-semibold text-silver">Checkout is not connected.</span> This page
            is the real subscription flow with the payment provider left unplugged — no card is
            collected and nothing can be charged. Everything in the app is currently free to use.
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {plans.map((plan) => {
          const active = plan.id === selected;
          const monthly = plan.interval === 'year' ? plan.amount / 12 : plan.amount;
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() => setSelected(plan.id)}
              aria-pressed={active}
              className={`focus-ring relative rounded-xl border p-5 text-left transition-colors ${
                active ? 'border-neon/50 bg-neon/[0.06]' : 'border-line bg-white/[0.018] hover:border-line-strong'
              }`}
            >
              {plan.savePercent ? (
                <span
                  className="absolute right-4 top-4 rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                  style={{ background: 'var(--brand-gradient)', color: '#021004' }}
                >
                  Save {plan.savePercent}%
                </span>
              ) : null}

              <p className="text-[13px] font-semibold text-silver">{plan.name}</p>
              <p className="mt-1.5 font-display text-[36px] font-extrabold italic leading-none tabular text-chalk">
                €{(plan.amount / 100).toFixed(2)}
                <span className="ml-1.5 font-sans text-[13px] font-medium not-italic text-muted">
                  /{plan.interval}
                </span>
              </p>
              {plan.interval === 'year' && (
                <p className="mt-1.5 text-[11.5px] tabular text-faint">
                  €{(monthly / 100).toFixed(2)} per month, billed yearly
                  {plan.compareAtAmount ? ` · normally €${(plan.compareAtAmount / 100).toFixed(2)}` : ''}
                </p>
              )}
            </button>
          );
        })}
      </div>

      <div>
        <button
          type="button"
          onClick={startCheckout}
          disabled={state === 'working'}
          className="btn btn-primary w-full py-3 text-[14px]"
        >
          <IconCrown className="h-[18px] w-[18px]" />
          {state === 'working' ? 'Opening checkout…' : 'Continue'}
        </button>
        {state === 'unavailable' && (
          <p className="mt-2.5 text-center text-[12.5px] text-muted">
            Checkout is not connected in this build, so nothing was charged. Every feature marked
            free below is already available to you.
          </p>
        )}
      </div>

      {/* Only shipped features are listed. A column headed "what Premium
          would add" is an advertisement for things that do not exist, and it
          stays empty until there is something real to put in it. */}
      <div className={`grid gap-4 ${paid.length ? 'md:grid-cols-2' : ''}`}>
        <FeatureList title="Free, and staying free" items={free} tone="free" />
        {paid.length > 0 && <FeatureList title="What Premium would add" items={paid} tone="paid" />}
      </div>

      <p className="text-[11.5px] leading-relaxed text-faint">
        Prices shown are illustrative. A subscription would never change a prediction: the model
        and its reasoning are the same for everyone.
      </p>
    </div>
  );
}

function FeatureList({
  title, items, tone,
}: { title: string; items: { title: string; detail: string }[]; tone: 'free' | 'paid' }) {
  return (
    <div className="rounded-xl border border-line bg-white/[0.018] p-4 sm:p-5">
      <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-silver">{title}</p>
      <ul className="mt-3.5 flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.title} className="flex gap-2.5">
            <span
              className={`mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                tone === 'free' ? 'bg-neon/15 text-neon' : 'bg-white/[0.07] text-muted'
              }`}
              aria-hidden
            >
              {tone === 'free' ? '✓' : '+'}
            </span>
            <span className="min-w-0">
              <span className="block text-[12.5px] font-medium text-chalk">{item.title}</span>
              <span className="block text-[12px] leading-relaxed text-muted">{item.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
