'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Wordmark } from './Logo';
import {
  IconDashboard, IconMatches, IconPredictions, IconTable, IconTarget,
  IconNews, IconCoach, IconCrown, IconInfo, IconMenu, IconClose,
} from './icons';

const PRIMARY = [
  { href: '/', label: 'Dashboard', Icon: IconDashboard },
  { href: '/matches', label: 'Matches', Icon: IconMatches },
  { href: '/predictions', label: 'Predictions', Icon: IconPredictions },
  { href: '/leagues', label: 'Leagues', Icon: IconTable },
  { href: '/track-record', label: 'Track record', Icon: IconTarget },
  { href: '/news', label: 'Football news', Icon: IconNews },
];

const SECONDARY = [
  { href: '/coach', label: 'AI Coach', Icon: IconCoach, soon: true },
  { href: '/about-data', label: 'About the data', Icon: IconInfo },
];

/** Mobile gets the five most used destinations as a tab bar. */
const TABS = [PRIMARY[0], PRIMARY[1], PRIMARY[2], PRIMARY[4], PRIMARY[5]];

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

function NavLink({
  href, label, Icon, active, soon, onNavigate,
}: {
  href: string; label: string; Icon: typeof IconDashboard; active: boolean; soon?: boolean; onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={`focus-ring group relative flex items-center gap-3 rounded-[11px] px-3 py-2.5 text-[13.5px] font-medium transition-colors ${
        active ? 'text-[#021004]' : 'text-muted hover:bg-white/[0.045] hover:text-chalk'
      }`}
      style={active ? { background: 'var(--brand-gradient)' } : undefined}
    >
      <Icon className="h-[19px] w-[19px] shrink-0" />
      <span className="truncate">{label}</span>
      {soon && (
        <span className={`ml-auto rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide ${
          active ? 'bg-black/15 text-[#021004]' : 'bg-white/[0.06] text-faint'
        }`}>
          Soon
        </span>
      )}
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-svh w-[232px] shrink-0 flex-col border-r border-line px-4 py-5 lg:flex">
      <div className="px-1 pb-6">
        <Wordmark size="md" />
      </div>

      <nav className="flex flex-col gap-1" aria-label="Main">
        {PRIMARY.map((item) => (
          <NavLink key={item.href} {...item} active={isActive(pathname, item.href)} />
        ))}
      </nav>

      <div className="gradient-rule my-5" />

      <nav className="flex flex-col gap-1" aria-label="More">
        {SECONDARY.map((item) => (
          <NavLink key={item.href} {...item} active={isActive(pathname, item.href)} />
        ))}
      </nav>

      <div className="mt-auto pt-6">
        <PremiumCard />
      </div>
    </aside>
  );
}

function PremiumCard() {
  return (
    <Link
      href="/premium"
      className="focus-ring block rounded-xl border border-line bg-forest/60 p-4 transition-colors hover:border-line-strong"
    >
      <IconCrown className="h-5 w-5 text-neon" />
      <p className="mt-2.5 text-[13.5px] font-semibold text-chalk">Premium</p>
      <p className="mt-1 text-[12px] leading-snug text-muted">
        AI Coach, value alerts and the match scanner.
      </p>
      <span
        className="mt-3 inline-flex w-full items-center justify-center rounded-[9px] px-3 py-2 text-[12.5px] font-semibold"
        style={{ background: 'var(--brand-gradient)', color: '#021004' }}
      >
        See plans
      </span>
    </Link>
  );
}

/** Mobile header: wordmark plus a sheet holding the full navigation. */
export function MobileHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-ink/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Wordmark size="sm" />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open navigation"
          className="focus-ring rounded-[10px] border border-line p-2 text-silver"
        >
          <IconMenu className="h-5 w-5" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 flex w-[270px] flex-col border-l border-line bg-ink px-4 py-5">
            <div className="flex items-center justify-between pb-5">
              <Wordmark size="sm" href={null} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close navigation"
                className="focus-ring rounded-[10px] border border-line p-2 text-silver"
              >
                <IconClose className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex flex-col gap-1" aria-label="Main">
              {[...PRIMARY, ...SECONDARY].map((item) => (
                <NavLink
                  key={item.href}
                  {...item}
                  active={isActive(pathname, item.href)}
                  onNavigate={() => setOpen(false)}
                />
              ))}
            </nav>
            <div className="mt-auto">
              <PremiumCard />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-ink/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      {TABS.map(({ href, label, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className="focus-ring flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium"
          >
            <Icon className={`h-[19px] w-[19px] ${active ? 'text-neon' : 'text-muted'}`} />
            <span className={active ? 'text-chalk' : 'text-muted'}>{label.split(' ')[0]}</span>
          </Link>
        );
      })}
    </nav>
  );
}
