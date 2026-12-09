import Link from 'next/link';

/** Legal footer. The gambling-harm line is not optional and is not a
 *  disclaimer buried in small print — it sits on every page. */
export function Footer() {
  return (
    <footer className="mt-10 border-t border-line px-4 py-7 sm:px-6">
      <div className="mx-auto flex max-w-shell flex-col gap-5">
        <p className="max-w-3xl text-[12px] leading-relaxed text-muted">
          MatchMetricz publishes statistical estimates, not betting advice. A probability is not a
          prediction of what will happen, and the model is beaten by the closing market more often
          than it beats it — the{' '}
          <Link href="/track-record" className="text-silver underline decoration-line underline-offset-2 hover:text-neon">
            track record
          </Link>{' '}
          shows exactly how often. Nothing here is a recommendation to stake money.
        </p>

        <p className="max-w-3xl text-[12px] leading-relaxed text-muted">
          <span className="font-semibold text-silver">18+.</span> Gambling can be addictive. If it
          stops being a game, help is free and confidential:{' '}
          <a
            href="https://www.loketkansspel.nl"
            target="_blank"
            rel="noreferrer noopener"
            className="text-silver underline decoration-line underline-offset-2 hover:text-neon"
          >
            Loket Kansspel
          </a>{' '}
          or <span className="tabular text-silver">0800-2000</span> (Netherlands, free),{' '}
          <a
            href="https://www.begambleaware.org"
            target="_blank"
            rel="noreferrer noopener"
            className="text-silver underline decoration-line underline-offset-2 hover:text-neon"
          >
            BeGambleAware
          </a>{' '}
          (UK).
        </p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-faint">
          <Link href="/about-data" className="hover:text-silver">Data sources</Link>
          <Link href="/track-record" className="hover:text-silver">Model accuracy</Link>
          <Link href="/premium" className="hover:text-silver">Premium</Link>
          <span className="ml-auto">© {new Date().getFullYear()} MatchMetricz</span>
        </div>
      </div>
    </footer>
  );
}
