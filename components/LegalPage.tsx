import type { ReactNode } from 'react';
import Link from 'next/link';

/** Shared layout for the terms and privacy pages: plain, readable, short. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="mx-auto w-full max-w-[760px] py-2">
      <p className="section-kicker">
        <b>Legal</b>
        <span aria-hidden className="h-px w-6 bg-white/20" />
        Last updated {updated}
      </p>
      <h1 className="display mt-2.5 text-[34px] text-chalk sm:text-[46px]">{title}</h1>
      <div className="legal mt-8 flex flex-col gap-7 text-[14px] leading-relaxed text-silver">{children}</div>
      <p className="mt-10 border-t border-line pt-5 text-[12.5px] text-faint">
        See also{' '}
        <Link href="/terms" className="text-silver underline-offset-4 hover:underline">Terms of Service</Link> ·{' '}
        <Link href="/privacy" className="text-silver underline-offset-4 hover:underline">Privacy Policy</Link>
      </p>
    </article>
  );
}

export function Clause({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-[17px] font-semibold text-chalk">{title}</h2>
      <div className="flex flex-col gap-2.5">{children}</div>
    </section>
  );
}
