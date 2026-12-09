import Link from 'next/link';
import { Card, CardHeader, PageHeader } from '@/components/ui';
import { IconCoach, IconInfo } from '@/components/icons';
import { coach } from '@/lib/ai/coach';

export const revalidate = 3600;

export const metadata = {
  title: 'AI Coach',
  description: 'A conversational explainer for any fixture — planned, not yet shipped.',
};

export default function CoachPage() {
  const provider = coach();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="AI Coach"
        subtitle="Ask about a fixture in plain language and get an answer grounded in the model's own numbers."
      />

      <Card className="border-neon/20 bg-forest/40">
        <div className="p-5 sm:p-7">
          <span className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-neon/12 text-neon">
            <IconCoach className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-[17px] font-semibold text-chalk">Not available in this build</h2>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted">
            A chat explainer needs a paid language-model API, and MatchMetricz runs entirely on free
            data sources. Rather than ship a box that invents football opinions, the feature waits
            until it can be grounded properly.
          </p>
          <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-muted">
            The seam is already in the codebase: implement the{' '}
            <code className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[12px] text-silver">AICoachProvider</code>{' '}
            interface, register it, and this page becomes a chat. Everything it would need — the
            probabilities, the factors and their measured weights — is already computed for every
            match.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/predictions" className="btn btn-primary">Browse predictions instead</Link>
            <Link href="/premium" className="btn btn-ghost">What Premium would add</Link>
          </div>
        </div>
      </Card>

      <Card className="mt-5">
        <CardHeader title="What you get today" icon={<IconInfo className="h-4 w-4" />} />
        <div className="px-4 py-4 text-[12.5px] leading-relaxed text-muted sm:px-5">
          <p>
            Every match page already answers the question the coach would: a &ldquo;Why this
            prediction&rdquo; panel listing each factor, which side it favours and how much of the
            movement it accounts for — measured by removing that factor and recomputing, not by
            asserting a weight.
          </p>
          <p className="mt-2.5 text-[11.5px] text-faint">
            Provider currently registered: <span className="text-silver">{provider.name}</span>
            {provider.available ? ' (available)' : ' (unconfigured)'}.
          </p>
        </div>
      </Card>
    </div>
  );
}
