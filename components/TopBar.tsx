import { Suspense } from 'react';
import Link from 'next/link';
import { SearchBar } from './Search';
import { IconBell } from './icons';
import { LEAGUES } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { scoreboard } from '@/lib/providers/espn';
import type { Match } from '@/lib/types';

/** The bar above every page: search, and a bell that counts matches actually
 *  in progress.
 *
 *  The mockup also had an account avatar and a light/dark switch. Neither is
 *  here, because there are no accounts to belong to an avatar and there is no
 *  light theme to switch to, and a control that does nothing is worse than no
 *  control. The bell earns its badge: the number is the live match count. */
export function TopBar() {
  return (
    <div className="sticky top-0 z-20 hidden items-center gap-3 border-b border-line bg-ink/80 px-6 py-3.5 backdrop-blur-xl lg:flex">
      <div className="min-w-0 flex-1">
        <SearchBar />
      </div>
      <Suspense fallback={<BellShell count={0} />}>
        <LiveBell />
      </Suspense>
    </div>
  );
}

async function LiveBell() {
  const batches = await Promise.all(
    LEAGUES.map((config) => soft(() => scoreboard(config.id), [] as Match[], `bell ${config.id}`)),
  );
  const live = batches.flat().filter((match) => match.state === 'live').length;
  return <BellShell count={live} />;
}

function BellShell({ count }: { count: number }) {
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
