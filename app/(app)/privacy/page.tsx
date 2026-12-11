import type { Metadata } from 'next';
import Link from 'next/link';
import { Clause, LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How MatchMetricz handles your data. Short version: no accounts, no tracking, no cookies.',
  alternates: { canonical: '/privacy' },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="11 December 2026">
      <Clause title="The short version">
        <p>
          MatchMetricz has no accounts, no sign-up, no advertising and no analytics or tracking. We do not set cookies
          and we do not sell or share personal data.
        </p>
      </Clause>

      <Clause title="What is processed when you visit">
        <p>
          Like any website, the servers that deliver our pages receive technical information with each request, such as
          your IP address, browser type and the page requested. Our hosting provider, Vercel, processes this to serve
          the site and keep it secure, and may keep it in short-lived logs. We do not use it to identify you.
        </p>
        <p>
          Club crests and some images load directly from the data providers&rsquo; image servers, which therefore also
          see your IP address and browser when you view them. Links to news articles take you to the publisher&rsquo;s
          own site, where its privacy policy applies.
        </p>
      </Clause>

      <Clause title="What is stored on your device">
        <p>
          Nothing beyond your browser&rsquo;s normal cache. Choices you make on a page, such as a bet-builder
          combination, stay in that page and are gone when you leave it.
        </p>
      </Clause>

      <Clause title="Your rights">
        <p>
          Under the GDPR you may ask what personal data is held about you and have it corrected or deleted. As we hold
          none beyond the hosting logs above, there is usually nothing to return, but you can still ask, and you may
          complain to your data protection authority (in the Netherlands, the Autoriteit Persoonsgegevens).
        </p>
      </Clause>

      <Clause title="Changes">
        <p>
          If this changes, for example if we add accounts or analytics, we will update this page first. See also our{' '}
          <Link href="/terms" className="text-chalk underline-offset-4 hover:underline">Terms of Service</Link>.
        </p>
      </Clause>
    </LegalPage>
  );
}
