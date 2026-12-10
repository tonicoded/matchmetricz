'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Keeps a page with a match in progress from going stale.
 *
 *  Everything here is rendered on the server, which means a page is a
 *  photograph: open it at 0-0 and it stays 0-0 until something makes it ask
 *  again. That was the whole bug — a card said 0-0, the match page said 1-0,
 *  and neither corrected itself. This asks again on a timer.
 *
 *  Two things it deliberately does not do. It does not tick while the tab is
 *  hidden, because a phone left open in a pocket should not keep a server
 *  busy. And it refreshes immediately on coming back into view, which is the
 *  moment a stale score is actually being looked at.
 *
 *  Mount it only when something on the page is live. `router.refresh()` costs
 *  a render on the server, so a page of finished fixtures should not ask. */
export function LiveRefresh({ seconds = 20 }: { seconds?: number }) {
  const router = useRouter();

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };

    const timer = setInterval(refreshIfVisible, Math.max(10, seconds) * 1000);
    document.addEventListener('visibilitychange', refreshIfVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [router, seconds]);

  return null;
}
