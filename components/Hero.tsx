import Link from 'next/link';
import { IconArrow } from './icons';

/** Dashboard hero.
 *
 *  No player photography anywhere in the app — licensing — so the backdrop is
 *  an abstract pitch in brand colours: a centre circle, a penalty box and the
 *  speed lines from the logo, all at low contrast so the headline stays the
 *  loudest thing on the screen.
 */
function Pitch() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 900 420"
      preserveAspectRatio="xMaxYMid slice"
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-[72%]"
    >
      <defs>
        <linearGradient id="hero-line" x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0%" stopColor="#1CDF33" stopOpacity="0" />
          <stop offset="45%" stopColor="#1CDF33" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#D4FF00" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id="hero-speed" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1CDF33" stopOpacity="0" />
          <stop offset="100%" stopColor="#39FF14" stopOpacity="0.5" />
        </linearGradient>
        <radialGradient id="hero-glow" cx="0.72" cy="0.42" r="0.62">
          <stop offset="0%" stopColor="#1CDF33" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#1CDF33" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="900" height="420" fill="url(#hero-glow)" />

      <g stroke="url(#hero-line)" strokeWidth="1.25" fill="none">
        <path d="M470 -40 L370 460" />
        <circle cx="470" cy="210" r="112" />
        <circle cx="470" cy="210" r="3.5" fill="#1CDF33" fillOpacity="0.4" stroke="none" />
        <path d="M900 62 H690 V358 H900" />
        <path d="M900 132 H790 V288 H900" />
        <path d="M690 210 a 66 66 0 0 0 -66 -66 M624 276 a 66 66 0 0 0 66 -66" />
      </g>

      {/* The logo's speed lines, echoed at the edge of legibility. */}
      <g stroke="url(#hero-speed)" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.5">
        {[96, 140, 184, 228, 272, 316].map((y, index) => (
          <path key={y} d={`M${150 + index * 18} ${y} H${300 + index * 44}`} />
        ))}
      </g>
    </svg>
  );
}

export function Hero({ fixtures, leagues, accuracy }: { fixtures: number; leagues: number; accuracy?: number }) {
  return (
    <section className="relative overflow-hidden rounded-[22px] border border-line bg-[#060907]">
      <Pitch />

      <div className="relative px-5 pb-6 pt-9 sm:px-9 sm:pb-7 sm:pt-12 lg:pt-16">
        <p className="eyebrow">Football intelligence</p>

        <h1 className="display mt-3 text-[46px] text-chalk sm:text-[68px] lg:text-[84px]">
          <span>Match</span>
          <span className="brand-text">Metricz</span>
        </h1>

        <p className="mt-4 max-w-[30rem] text-[14px] leading-relaxed text-silver sm:text-[15.5px]">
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
