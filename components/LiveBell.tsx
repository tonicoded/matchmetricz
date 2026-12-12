'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { IconBell } from './icons';

/** The bell in the top bar: the number of matches in progress.
 *
 *  It used to be counted on the server, which put nine live scoreboards (15s
 *  cache) inside every page, and Next then rebuilt every page -- the model with
 *  it -- every fifteen seconds someone visited. Counted here instead, from
 *  /api/matches, which the CDN answers for everyone (30s while live, 5 minutes
 *  otherwise). It asks again while the tab is visible. */
export function LiveBell() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let stopped = false;
    const load = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const response = await fetch('/api/matches');
        if (!response.ok) return;
        const data = (await response.json()) as { matches?: Array<{ state?: string }> };
        if (!stopped) setCount((data.matches ?? []).filter((match) => match.state === 'live').length);
      } catch {
        /* The bell simply keeps its last count. */
      }
    };
    void load();
    const timer = setInterval(load, 60_000);
    document.addEventListener('visibilitychange', load);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);

  return (
    <Link
      href="/matches"
      aria-label={count ? `${count} matches in progress` : 'No matches in progress'}
      className="focus-ring relative flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[12px] border border-line text-silver transition-colors hover:text-chalk"
    >
      <IconBell className="h-[18px] w-[18px]" />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-live px-1 text-[10px] font-semibold tabular-nums text-white">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}
