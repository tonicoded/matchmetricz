import { PageHeader } from '@/components/ui';
import { Paywall } from '@/components/Paywall';
import { catalogPlans, billingConnected, premiumFeatures } from '@/lib/billing/plans';

export const revalidate = 3600;

export const metadata = {
  title: 'Premium',
  description: 'What a MatchMetricz subscription would add, and what stays free.',
};

export default function PremiumPage() {
  // Price ids never reach the browser.
  const plans = catalogPlans().map(({ stripePriceId, ...plan }) => plan);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Premium"
        subtitle="Everything the model does today is free and stays free. Premium is for the features that cost us money to run."
      />
      <Paywall plans={plans} features={premiumFeatures()} connected={billingConnected()} />
    </div>
  );
}
