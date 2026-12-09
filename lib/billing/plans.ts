/** Plan catalogue for the Premium page.
 *
 *  Deliberately not wired to Stripe yet: `/api/billing/checkout` returns a
 *  "not connected" response instead of creating a session. The shapes match
 *  what a Stripe integration needs, so connecting it later means filling in
 *  `lib/billing/stripe.ts` and setting the env vars — no UI changes. */

export type PlanId = 'monthly' | 'yearly';

export interface Plan {
  id: PlanId;
  name: string;
  amount: number;
  currency: string;
  interval: 'month' | 'year';
  compareAtAmount?: number;
  savePercent?: number;
  /** Set once a real Stripe price exists for this plan. */
  stripePriceId?: string;
}

const MONTHLY = 799;
const YEARLY = 5999;

export function catalogPlans(): Plan[] {
  const yearlyMonthly = YEARLY / 12;
  return [
    {
      id: 'yearly',
      name: 'Yearly',
      amount: YEARLY,
      currency: 'eur',
      interval: 'year',
      compareAtAmount: MONTHLY * 12,
      savePercent: Math.floor(((MONTHLY * 12 - YEARLY) / (MONTHLY * 12)) * 100),
      stripePriceId: process.env.STRIPE_PRICE_YEARLY,
    },
    {
      id: 'monthly',
      name: 'Monthly',
      amount: MONTHLY,
      currency: 'eur',
      interval: 'month',
      stripePriceId: process.env.STRIPE_PRICE_MONTHLY,
    },
  ].map((plan) => plan as Plan);
}

export function isPlanId(value: unknown): value is PlanId {
  return value === 'monthly' || value === 'yearly';
}

/** True only when a real Stripe secret and price ids are configured. */
export function billingConnected(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_MONTHLY && process.env.STRIPE_PRICE_YEARLY,
  );
}

/** Everything in v1 is free. The gate exists so the paywall can be switched on
 *  without rewriting pages. */
export function premiumFeatures() {
  return [
    { title: 'Every league, every fixture', detail: 'Predictions across all seven competitions, refreshed continuously.', free: true },
    { title: 'Full "why" breakdown', detail: 'Each factor, its direction and its measured weight.', free: true },
    { title: 'Model vs market', detail: 'Where our number disagrees with the closing line.', free: true },
    { title: 'Published track record', detail: 'Walk-forward accuracy, Brier score and calibration.', free: true },
    { title: 'AI Coach', detail: 'Ask anything about a fixture in plain language.', free: false },
    { title: 'Value alerts', detail: 'A notification when the model and the market diverge sharply.', free: false },
    { title: 'Match Scanner', detail: 'Scan a fixture list and surface the strongest disagreements.', free: false },
  ];
}
