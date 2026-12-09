import Link from 'next/link';
import { IconArrow, IconPredictions, IconScales, IconTarget } from './icons';

/** Dashboard hero.
 *
 *  No player photography anywhere in the app — licensing — so the backdrop is
 *  an abstract pitch drawn in brand colours: centre circle, penalty arcs and
 *  the speed lines from the logo. */
function PitchLines() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 800 340"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id="pitch-stroke" x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor="#00C21A" stopOpacity="0.5" />
          <stop offset="55%" stopColor="#1CDF33" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#D4FF00" stopOpacity="0.12" />
        </linearGradient>
        <linearGradient id="speed" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1CDF33" stopOpacity="0" />
          <stop offset="70%" stopColor="#39FF14" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#D4FF00" stopOpacity="0.75" />
        </linearGradient>
        <radialGradient id="glow" cx="0.78" cy="0.3" r="0.6">
          <stop offset="0%" stopColor="#1CDF33" stopOpacity="0.17" />
          <stop offset="100%" stopColor="#1CDF33" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="800" height="340" fill="url(#glow)" />

      <g stroke="url(#pitch-stroke)" strokeWidth="1.2" fill="none">
        <path d="M560 -40 L470 380" />
        <circle cx="560" cy="170" r="96" />
        <circle cx="560" cy="170" r="3" fill="url(#pitch-stroke)" />
        <path d="M800 46 H660 V294 H800" />
        <path d="M800 106 H722 V234 H800" />
        <path d="M660 170 a 58 58 0 0 0 -58 -58 M602 228 a 58 58 0 0 0 58 -58" />
      </g>

      {/* The logo's speed lines, echoed at low contrast. */}
      <g stroke="url(#speed)" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.5">
        {[62, 104, 146, 188, 230, 272].map((y, index) => (
          <path key={y} d={`M${26 + index * 14} ${y} H${150 + index * 58}`} />
        ))}
      </g>
    </svg>
  );
}

const CAPABILITIES = [
  { Icon: IconPredictions, label: 'Predict' },
  { Icon: IconScales, label: 'Compare' },
  { Icon: IconTarget, label: 'Verify' },
];

export function Hero({ fixtures, leagues }: { fixtures: number; leagues: number }) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-forest/45">
      <PitchLines />
      <div className="relative px-5 py-8 sm:px-8 sm:py-11 lg:py-14">
        <h1 className="font-display text-[42px] font-extrabold italic leading-[0.92] tracking-tight sm:text-[62px] lg:text-[76px]">
          <span className="text-chalk">Match</span>
          <span className="brand-text">Metricz</span>
        </h1>
        <p className="mt-2.5 max-w-xl text-[14px] leading-relaxed text-silver sm:text-[15.5px]">
          Football intelligence, powered by data. Every fixture gets a probability, a predicted
          scoreline and the reasoning behind it — and we publish how often it is right.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2.5">
          {CAPABILITIES.map(({ Icon, label }) => (
            <span key={label} className="flex items-center gap-2 text-[13px] font-medium text-silver">
              <Icon className="h-[18px] w-[18px] text-neon" />
              {label}
            </span>
          ))}
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link href="/predictions" className="btn btn-primary group">
            See today&rsquo;s predictions
            <IconArrow className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link href="/track-record" className="btn btn-ghost">
            How accurate is it?
          </Link>
        </div>

        {fixtures > 0 && (
          <p className="mt-6 text-[12px] text-faint">
            <span className="tabular text-silver">{fixtures}</span> fixtures modelled across{' '}
            <span className="tabular text-silver">{leagues}</span> competitions this week.
          </p>
        )}
      </div>
    </section>
  );
}
