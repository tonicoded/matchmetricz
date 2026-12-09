import Link from 'next/link';
import { Wordmark } from '@/components/Logo';

export default function NotFound() {
  return (
    <main className="relative z-10 flex min-h-svh flex-col items-center justify-center gap-5 px-6 text-center">
      <Wordmark size="lg" />
      <div>
        <p className="font-display text-[56px] font-extrabold italic leading-none brand-text">404</p>
        <p className="mt-2 text-[14px] text-silver">That page does not exist.</p>
        <p className="mt-1 text-[12.5px] text-muted">
          A fixture link can expire once a match drops out of the source&rsquo;s window.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-primary">Back to the dashboard</Link>
        <Link href="/matches" className="btn btn-ghost">Browse matches</Link>
      </div>
    </main>
  );
}
