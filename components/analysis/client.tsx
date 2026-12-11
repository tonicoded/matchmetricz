'use client';

import { useEffect, useState } from 'react';

/** "Kick-off in 3h 12m". Rendered after mount only, so the server's clock
 *  never ends up in the page. Ticks every second in the final hour. */
export function Countdown({ iso }: { iso: string }) {
  const target = new Date(iso).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const left = target - Date.now();
    const id = setInterval(() => setNow(Date.now()), left < 3_600_000 ? 1000 : 30_000);
    return () => clearInterval(id);
  }, [target]);

  if (now === null || !Number.isFinite(target)) return <span className="opacity-0">.</span>;
  const ms = target - now;
  if (ms <= 0) return <span>Kick-off</span>;

  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const text =
    d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(sec).padStart(2, '0')}s`;
  return (
    <span className="tabular" suppressHydrationWarning>
      in {text}
    </span>
  );
}

/** Local kick-off clock and date, in the reader's own timezone. */
export function LocalKickoff({ iso }: { iso: string }) {
  const [text, setText] = useState<{ time: string; date: string } | null>(null);
  useEffect(() => {
    const date = new Date(iso);
    setText({
      time: date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
      date: date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }),
    });
  }, [iso]);
  return (
    <>
      <span className="block">{text?.time ?? ' '}</span>
      <span className="mt-2 block text-[12px] font-medium not-italic tracking-normal text-muted sm:text-[13px]">
        {text?.date ?? ' '}
      </span>
    </>
  );
}

/** The chapter bar. Sticks under the top bar and lights the chapter in view. */
export function SectionNav({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);

  useEffect(() => {
    const seen = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry.intersectionRatio);
        // The first chapter (in page order) that is meaningfully on screen.
        const first = items.find((item) => (seen.get(item.id) ?? 0) > 0.05);
        if (first) setActive(first.id);
      },
      { rootMargin: '-140px 0px -45% 0px', threshold: [0, 0.05, 0.25, 0.5] },
    );
    for (const item of items) {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav
      aria-label="On this page"
      className="sticky top-[57px] z-20 -mx-4 border-b border-line bg-ink/80 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:top-[67px]"
    >
      <div className="no-bar flex gap-1 overflow-x-auto">
        {items.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className="section-tab focus-ring"
            data-active={active === item.id}
            onClick={() => setActive(item.id)}
          >
            {item.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
