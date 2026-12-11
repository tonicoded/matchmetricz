import type { Metadata } from 'next';
import { Clause, LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'The terms for using MatchMetricz.',
  alternates: { canonical: '/terms' },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="11 December 2026">
      <Clause title="1. What MatchMetricz is">
        <p>
          MatchMetricz publishes statistical estimates about football matches: probabilities, expected goals, simulated
          league tables and comparisons with bookmaker prices. By using the site you agree to these terms.
        </p>
      </Clause>

      <Clause title="2. Information only, not advice">
        <p>
          Everything on the site is a statistical estimate, not a prediction of what will happen and not betting,
          financial or any other advice. A 70% chance means the other outcome happens three times in ten. Odds, value
          readings, fair prices and bet-builder figures are shown for information and comparison only. We do not take
          bets, we are not a bookmaker and we do not link to one.
        </p>
        <p>
          If you choose to bet, you do so entirely at your own risk and responsibility, only where it is legal for you,
          and only if you are 18 or older (or the legal age where you live). Never stake money you cannot afford to
          lose. If gambling stops being fun, organisations such as BeGambleAware, GamCare or, in the Netherlands, the
          Loket Kansspel can help.
        </p>
      </Clause>

      <Clause title="3. Accuracy and availability">
        <p>
          We work hard to keep the numbers correct and up to date, but fixtures, scores, line-ups, injuries, prices and
          the model&rsquo;s output can be late, incomplete or wrong. The site is provided &ldquo;as is&rdquo; and may
          change, pause or stop without notice. To the fullest extent the law allows, we are not liable for any loss or
          damage arising from using, or relying on, the site.
        </p>
      </Clause>

      <Clause title="4. Third-party data">
        <p>
          Match data comes from third parties, including ESPN (fixtures, scores, line-ups, standings, crests and
          prices), football-data.co.uk (historical results, statistics and expected goals), the official Fantasy Premier
          League game (player availability) and news publishers&rsquo; public feeds. These sources are not affiliated
          with MatchMetricz and do not endorse it. Club names, crests and competition marks belong to their owners and
          are used only to identify the teams and competitions concerned. News headlines link to, and remain the
          property of, their publishers.
        </p>
      </Clause>

      <Clause title="5. Acceptable use">
        <p>
          Use the site for personal, non-commercial purposes. Do not scrape it at volume, overload it, attempt to break
          its security, or republish its content as your own. You may share links to any page.
        </p>
      </Clause>

      <Clause title="6. Our content">
        <p>
          The site&rsquo;s design, text, model output and code are owned by MatchMetricz, except for third-party material
          described above.
        </p>
      </Clause>

      <Clause title="7. Changes and law">
        <p>
          We may update these terms; the date at the top shows the latest version, and continuing to use the site means
          you accept it. These terms are governed by Dutch law.
        </p>
      </Clause>
    </LegalPage>
  );
}
