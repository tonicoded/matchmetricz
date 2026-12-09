import Link from 'next/link';
import type { NewsItem } from '@/lib/types';
import { IconArrow } from './icons';
import { timeAgo } from './NewsList';

/** The live headline panel that fills the right of the hero.
 *
 *  This space used to hold an abstract pitch drawing. Decoration earns
 *  nothing on the busiest surface in the app, so it now carries real,
 *  moving content instead: the newest football story with its publisher's
 *  own image, and the three behind it. */
function LiveHeadlines({ items }: { items: NewsItem[] }) {
  // The lead slot needs a picture to work, so lead with the newest item that
  // has one rather than forcing the newest item into a slot it cannot fill.
  const lead = items.find((item) => item.image) ?? items[0];
  const rest = items.filter((item) => item.id !== lead?.id).slice(0, 3);

  if (!lead) {
    return (
      <div className="flex h-full min-h-[220px] items-center justify-center">
        <p className="text-[12.5px] text-faint">Headlines are unavailable right now.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2">
          <span className="relative flex h-2 w-2 items-center justify-center">
            <span className="absolute h-2 w-2 animate-ping rounded-full bg-neon/60" />
            <span className="relative h-[5px] w-[5px] rounded-full bg-neon" />
          </span>
          <span className="eyebrow !text-neon">Live feed</span>
        </span>
        <Link
          href="/news"
          className="focus-ring group inline-flex items-center gap-1 rounded-md text-[12px] font-medium text-muted transition-colors hover:text-chalk"
        >
          All news
          <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      <a
        href={lead.url}
        target="_blank"
        rel="noreferrer noopener"
        className="focus-ring group mt-3 block overflow-hidden rounded-[14px] border border-line transition-colors hover:border-line-strong"
      >
        {lead.image && (
          // Hotlinked from the publisher at their own resolution — nothing is
          // bundled and no photograph is ever rehosted here.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={lead.image}
            alt=""
            loading="eager"
            className="aspect-[16/9] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        )}
        <div className="p-3.5">
          <p className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-chalk">
            {lead.title}
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-faint">
            <span className="font-medium text-muted">{lead.source}</span>
            <span aria-hidden>·</span>
            <time dateTime={lead.publishedAt} suppressHydrationWarning>
              {timeAgo(lead.publishedAt)}
            </time>
          </p>
        </div>
      </a>

      <ul className="mt-1 flex flex-col divide-y divide-line">
        {rest.map((item) => (
          <li key={item.id}>
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer noopener"
              className="focus-ring group block py-2.5"
            >
              <p className="line-clamp-2 text-[12.5px] font-medium leading-snug text-silver transition-colors group-hover:text-chalk">
                {item.title}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-faint">
                <span>{item.source}</span>
                <span aria-hidden>·</span>
                <time dateTime={item.publishedAt} suppressHydrationWarning>
                  {timeAgo(item.publishedAt)}
                </time>
              </p>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Hero({
  fixtures,
  leagues,
  accuracy,
  news = [],
}: {
  fixtures: number;
  leagues: number;
  accuracy?: number;
  news?: NewsItem[];
}) {
  return (
    <section className="relative overflow-hidden rounded-[22px] border border-line bg-[#060907]">
      {/* A single soft wash off the right edge, instead of a drawing. It is
          there to stop the panel reading as a flat rectangle, and that is
          all it is asked to do. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 90% at 86% 18%, rgba(28,223,51,0.10) 0%, rgba(28,223,51,0.03) 42%, transparent 72%)',
        }}
      />

      <div className="relative grid lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
        <div className="flex flex-col justify-center px-5 pb-8 pt-9 sm:px-9 sm:pt-12 lg:py-10">
          <p className="eyebrow">Football intelligence</p>

          <h1 className="display mt-3 text-[46px] text-chalk sm:text-[62px] lg:text-[72px]">
            <span>Match</span>
            <span className="brand-text">Metricz</span>
          </h1>

          <p className="mt-4 max-w-[28rem] text-[14px] leading-relaxed text-silver sm:text-[15px]">
            A probability, a predicted scoreline and the reasoning behind it — for every fixture in
            Europe&rsquo;s top competitions. We publish how often it is right.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Link href="/predictions" className="btn btn-primary group">
              Today&rsquo;s predictions
              <IconArrow className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link href="/track-record" className="btn btn-ghost">
              How accurate is it?
            </Link>
          </div>
        </div>

        <div className="border-t border-line px-5 py-5 sm:px-9 lg:border-l lg:border-t-0 lg:px-6">
          <LiveHeadlines items={news} />
        </div>
      </div>

      {/* Facts, not slogans. Every figure here is counted, never asserted. */}
      <dl className="relative grid grid-cols-3 border-t border-line">
        {[
          { label: 'Fixtures modelled', value: String(fixtures) },
          { label: 'Competitions', value: String(leagues) },
          {
            label: accuracy ? '1X2 correct, measured' : 'Data sources',
            value: accuracy ? `${(accuracy * 100).toFixed(1)}%` : 'Free',
          },
        ].map((item, index) => (
          <div
            key={item.label}
            className={`px-5 py-4 sm:px-9 sm:py-5 ${index > 0 ? 'border-l border-line' : ''}`}
          >
            <dd className="stat text-[22px] text-chalk sm:text-[28px]">{item.value}</dd>
            <dt className="mt-1.5 text-[11px] font-medium leading-tight text-muted sm:text-[12px]">
              {item.label}
            </dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
