import Link from 'next/link';

/** Site footer: what the numbers are and where to check them. This is a
 *  statistics site, so the footer explains what a probability is rather than
 *  carrying the warnings a betting operator has to show. */
export function Footer() {
  return (
    <footer className="mt-10 border-t border-line px-4 py-7 sm:px-6">
      <div className="mx-auto flex max-w-shell flex-col gap-5">
        <p className="max-w-3xl text-[12px] leading-relaxed text-muted">
          These are probabilities, not calls. 70% means that if this match were played a hundred
          times, we would expect that result in about seventy of them. Thirty times it goes the
          other way, and that is the model working, not failing.
        </p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-faint">
          <Link href="/terms" className="hover:text-silver">Terms of Service</Link>
          <Link href="/privacy" className="hover:text-silver">Privacy Policy</Link>
          <span className="ml-auto">© {new Date().getFullYear()} MatchMetricz</span>
        </div>
      </div>
    </footer>
  );
}
