'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Wordmark } from './Logo';
import {
  IconClose,
  IconCoach,
  IconCrown,
  IconDashboard,
  IconInfo,
  IconMatches,
  IconMenu,
  IconNews,
  IconPredictions,
  IconScan,
  IconTable,
} from './icons';

const PRIMARY = [
  { href: '/', label: 'Dashboard', short: 'Home', Icon: IconDashboard },
  { href: '/scanner', label: 'Match Scanner', short: 'Scan', Icon: IconScan },
  { href: '/matches', label: 'Matches', short: 'Matches', Icon: IconMatches },
  { href: '/predictions', label: 'Predictions', short: 'Predict', Icon: IconPredictions },
  { href: '/news', label: 'Football News', short: 'News', Icon: IconNews },
  { href: '/coach', label: 'AI Coach', short: 'Coach', Icon: IconCoach },
  { href: '/leagues', label: 'Rankings', short: 'Table', Icon: IconTable },
];

const SECONDARY = [
  { href: '/about-data', label: 'About the data', short: 'Data', Icon: IconInfo },
];

/** Five is the most a tab bar fits before the labels start truncating, and
 *  the list is seven long now. Rankings and AI Coach live in the sheet. */
const TABS = PRIMARY.filter((item) => item.href !== '/leagues' && item.href !== '/coach');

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
        active ? 'bg-white/[0.07] text-chalk' : 'text-muted hover:text-chalk'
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
    <aside className="sticky top-0 hidden h-svh w-[252px] shrink-0 flex-col border-r border-line px-4 py-5 lg:flex">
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
      className="focus-ring card tap block p-4"
    >
      <div className="flex items-center gap-2">
        <IconCrown className="h-[17px] w-[17px] text-silver" />
        <p className="text-[13px] font-semibold text-chalk">Premium</p>
      </div>
      <p className="mt-2 text-[11.5px] leading-snug text-muted">
        Every competition, every fixture, with the reasoning behind each number.
      </p>
      {/* Ghost, not flood. The hero already owns the one green button on the
          screen, and two of them turn both into decoration. */}
      <span className="btn btn-ghost mt-3.5 w-full !py-2 !text-[12.5px]">See plans</span>
    </Link>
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
          <div className="absolute inset-y-0 right-0 flex w-[272px] flex-col border-l border-line bg-[#060807] px-4 py-5">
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
            <div className="mt-auto">
              <PremiumCard />
            </div>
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
        className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-1 rounded-[20px] border border-line-strong bg-[#0B0E0C]/95 p-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.6)] backdrop-blur-xl"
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
