import Link from 'next/link';

/** Site footer: what the numbers are, where they came from, and the links to
 *  check both. MatchMetricz is a statistics site — it models football results
 *  and publishes how well it does — so the footer says that plainly rather
 *  than carrying the warnings a betting operator is required to show. */
export function Footer() {
  return (
    <footer className="mt-10 border-t border-line px-4 py-7 sm:px-6">
      <div className="mx-auto flex max-w-shell flex-col gap-5">
        <p className="max-w-3xl text-[12px] leading-relaxed text-muted">
          MatchMetricz publishes statistical estimates. A probability is not a prediction of what
          will happen — it is how often an outcome lands over many matches, and the{' '}
          <Link href="/track-record" className="text-silver underline decoration-line underline-offset-2 hover:text-neon">
            track record
          </Link>{' '}
          measures whether ours hold up.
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
