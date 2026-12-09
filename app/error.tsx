'use client';

import Link from 'next/link';
import { Wordmark } from '@/components/Logo';

/** Last-resort boundary. Individual widgets already degrade on their own, so
 *  reaching this means something structural broke. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="relative z-10 flex min-h-svh flex-col items-center justify-center gap-5 px-6 text-center">
      <Wordmark size="lg" />
      <div>
        <p className="text-[15px] font-semibold text-chalk">Something went wrong</p>
        <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-muted">
          One of the data sources answered in a way we did not expect. Trying again usually fixes
          it — the page rebuilds from scratch.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="btn btn-primary">Try again</button>
        <Link href="/" className="btn btn-ghost">Back to the dashboard</Link>
      </div>
    </main>
  );
}
