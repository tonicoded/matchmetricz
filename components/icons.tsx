/** Hand-drawn 20px icons on a 24 grid: one visual weight across the whole app,
 *  and no icon-font payload. */
import type { SVGProps } from 'react';

type Props = SVGProps<SVGSVGElement>;

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const IconDashboard = (p: Props) => (
  <svg {...base} {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.8V20h14V9.8" /><path d="M9.5 20v-5.5h5V20" /></svg>
);
export const IconMatches = (p: Props) => (
  <svg {...base} {...p}><rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="M3 9.5h18M8 4.5v15M16 4.5v15" /></svg>
);
export const IconPredictions = (p: Props) => (
  <svg {...base} {...p}><path d="M4 19V11M9.33 19V6M14.67 19v-9M20 19V4" /></svg>
);
export const IconTable = (p: Props) => (
  <svg {...base} {...p}><path d="M7 20V9M12 20V4M17 20v-7" /><path d="M3.5 20h17" /></svg>
);
export const IconTrophy = (p: Props) => (
  <svg {...base} {...p}><path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 6H4.5v1.5A3.5 3.5 0 0 0 8 11M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11" /><path d="M12 14v3M9 20h6M10 17h4" /></svg>
);
export const IconTarget = (p: Props) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /></svg>
);
export const IconNews = (p: Props) => (
  <svg {...base} {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 9.5h6M7 13h6M7 16h3.5M16.5 9.5h1M16.5 13h1" /></svg>
);
export const IconCoach = (p: Props) => (
  <svg {...base} {...p}><path d="M20 12a7.5 7.5 0 0 1-7.5 7.5H7l-3 2.5v-4.3A7.5 7.5 0 0 1 12.5 4.5 7.5 7.5 0 0 1 20 12Z" /><path d="M9 11.5h7M9 14.5h4" /></svg>
);
export const IconCrown = (p: Props) => (
  <svg {...base} {...p}><path d="m3.5 7 3.8 3.2L12 4.5l4.7 5.7L20.5 7l-1.6 10.5H5.1L3.5 7Z" /><path d="M5.1 20h13.8" /></svg>
);
export const IconInfo = (p: Props) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5M12 7.9v.2" /></svg>
);
export const IconSearch = (p: Props) => (
  <svg {...base} {...p}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
);
export const IconArrow = (p: Props) => (
  <svg {...base} {...p}><path d="M5 12h13M13 6.5 18.5 12 13 17.5" /></svg>
);
export const IconClock = (p: Props) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 1.8" /></svg>
);
export const IconChevron = (p: Props) => (
  <svg {...base} {...p}><path d="m9 5.5 6.5 6.5L9 18.5" /></svg>
);
export const IconClose = (p: Props) => (
  <svg {...base} {...p}><path d="m6.5 6.5 11 11M17.5 6.5l-11 11" /></svg>
);
export const IconMenu = (p: Props) => (
  <svg {...base} {...p}><path d="M4 7h16M4 12h16M4 17h16" /></svg>
);
export const IconScales = (p: Props) => (
  <svg {...base} {...p}><path d="M12 4v16M7 20h10" /><path d="M5 9h6l-3-4-3 4ZM13 9h6l-3-4-3 4Z" /><path d="M2.5 9a3.5 3.5 0 0 0 7 0M14.5 9a3.5 3.5 0 0 0 7 0" /></svg>
);
