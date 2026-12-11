'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Wordmark } from './Logo';
import {
  IconClose,
  IconCoach,
  IconDashboard,
  IconInfo,
  IconMatches,
  IconMenu,
  IconNews,
  IconPredictions,
  IconScales,
  IconScan,
  IconTable,
  IconTrophy,
} from './icons';

const PRIMARY = [
  { href: '/', label: 'Dashboard', short: 'Home', Icon: IconDashboard },
  { href: '/scanner', label: 'Match Scanner', short: 'Scan', Icon: IconScan },
  { href: '/matches', label: 'Matches', short: 'Matches', Icon: IconMatches },
  { href: '/predictions', label: 'Predictions', short: 'Predict', Icon: IconPredictions },
  { href: '/value', label: 'Value Finder', short: 'Value', Icon: IconScales },
  { href: '/title-race', label: 'Title Race', short: 'Race', Icon: IconTrophy },
  { href: '/news', label: 'Football News', short: 'News', Icon: IconNews },
  { href: '/coach', label: 'AI Coach', short: 'Coach', Icon: IconCoach },
  { href: '/leagues', label: 'Competitions', short: 'Leagues', Icon: IconTable },
];

const SECONDARY = [
  { href: '/about-data', label: 'About the data', short: 'Data', Icon: IconInfo },
];

/** Five is the most a tab bar fits before the labels start truncating. The
 *  rest live in the sheet behind the menu button. */
const TAB_HREFS = ['/', '/matches', '/predictions', '/value', '/title-race'];
const TABS = TAB_HREFS.map((href) => PRIMARY.find((item) => item.href === href)!);

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  if (href === '/matches') return pathname.startsWith('/matches') || pathname.startsWith('/match/');
  return pathname.startsWith(href);
}

function NavLink({
  href,
  label,
  Icon,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  Icon: typeof IconDashboard;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={`focus-ring relative flex items-center gap-3 rounded-[11px] px-3 py-2 text-[13.5px] font-medium transition-colors ${
        active
          ? 'bg-gradient-to-r from-white/[0.11] to-white/[0.025] text-chalk shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]'
          : 'text-muted hover:bg-white/[0.03] hover:text-chalk'
      }`}
    >
      {/* A short white bar marks the current page. It used to be neon, which
          meant the navigation claimed the one colour that is supposed to mean
          "the model says so" — and it claimed it on every screen. */}
      <span
        aria-hidden
        className={`absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-chalk transition-opacity ${
          active ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-chalk' : ''}`} />
      <span className="truncate">{label}</span>
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-svh w-[252px] shrink-0 flex-col border-r border-line bg-black/25 px-4 py-5 backdrop-blur-xl lg:flex">
      {/* The logo mark is 2.6:1, so the full wordmark at `md` overruns a rail
          this narrow and the final letters get clipped. */}
      <div className="pb-7 pl-1">
        <Wordmark size="sm" />
      </div>

      <nav className="flex flex-col gap-0.5" aria-label="Main">
        {PRIMARY.map((item) => (
          <NavLink key={item.href} {...item} active={isActive(pathname, item.href)} />
        ))}
      </nav>

      <hr className="rule my-4" />

      <nav className="flex flex-col gap-0.5" aria-label="More">
        {SECONDARY.map((item) => (
          <NavLink key={item.href} {...item} active={isActive(pathname, item.href)} />
        ))}
      </nav>

      <Link
        href="/about-data"
        className="focus-ring group mt-auto block overflow-hidden rounded-[18px] border border-white/[0.08] bg-gradient-to-br from-neon/[0.12] via-white/[0.02] to-transparent p-4 transition-colors hover:border-neon/30"
      >
        <p className="flex items-center gap-2 text-[12.5px] font-semibold text-chalk">
          <span className="h-1.5 w-1.5 rounded-full bg-neon shadow-[0_0_10px_rgba(28,223,51,0.9)]" />
          Every number, explained
        </p>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
          Goals model, Elo, form and the market, on free and open data. See how it all fits together.
        </p>
        <p className="mt-2.5 text-[11.5px] font-semibold text-neon transition-transform group-hover:translate-x-0.5">
          How it works →
        </p>
      </Link>
    </aside>
  );
}

export function MobileHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // A sheet that stays open behind a new page is a bug people remember.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-ink/90 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Wordmark size="sm" />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open navigation"
          className="focus-ring -mr-1 rounded-[10px] p-2 text-silver"
        >
          <IconMenu className="h-5 w-5" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 flex w-[272px] flex-col border-l border-line bg-[#141A16] px-4 py-5">
            <div className="flex items-center justify-between px-1 pb-6">
              <Wordmark size="sm" href={null} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close navigation"
                className="focus-ring -mr-1 rounded-[10px] p-2 text-silver"
              >
                <IconClose className="h-[18px] w-[18px]" />
              </button>
            </div>
            <nav className="flex flex-col gap-0.5" aria-label="Main">
              {[...PRIMARY, ...SECONDARY].map((item) => (
                <NavLink
                  key={item.href}
                  {...item}
                  active={isActive(pathname, item.href)}
                  onNavigate={() => setOpen(false)}
                />
              ))}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}

/** Floating tab bar. Detached from the screen edge so content scrolls under
 *  it rather than butting against it. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
      <nav
        aria-label="Main"
        className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-1 rounded-[20px] border border-line-strong bg-[#1D241F]/95 p-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.6)] backdrop-blur-xl"
      >
        {TABS.map(({ href, short, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`focus-ring flex flex-1 flex-col items-center gap-1 rounded-[14px] py-2 transition-colors ${
                active ? 'bg-chalk text-[#080a09]' : 'text-muted'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
              <span className="text-[9.5px] font-semibold tracking-tight">{short}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
