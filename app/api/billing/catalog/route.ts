import { billingConnected, catalogPlans, premiumFeatures } from '@/lib/billing/plans';
import { ok } from '@/lib/api';

export const revalidate = 3_600;

export async function GET() {
  return ok(
    {
      plans: catalogPlans().map(({ stripePriceId, ...plan }) => plan),
      features: premiumFeatures(),
      // The paywall is presentational until Stripe is connected.
      checkoutAvailable: billingConnected(),
    },
    3_600,
  );
}
