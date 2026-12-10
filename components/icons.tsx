/** Icons.
 *
 *  Lucide, re-exported under our own names and locked to one weight and grid.
 *  Routing everything through this file means the whole app can change icon
 *  set later without touching a single page, and nobody can quietly ship an
 *  icon at a different stroke width.
 *
 *  Stroke 1.75 at 18–20px is the weight that sits level with Inter's text
 *  colour; thinner reads washed out on a near-black ground, thicker shouts. */

import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChartColumn,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Crown,
  Info,
  LayoutGrid,
  ListOrdered,
  Menu,
  MessageSquare,
  Newspaper,
  Play,
  Radar,
  Scale,
  Search,
  Send,
  Settings,
  Sparkles,
  Target,
  Trophy,
  X,
  Zap,
  type LucideProps,
} from 'lucide-react';

export type IconProps = LucideProps;

/** Every icon in the app carries the same stroke, whatever size it is used at. */
function tune(Icon: typeof Activity) {
  return function Tuned({ strokeWidth = 1.75, ...props }: LucideProps) {
    return <Icon strokeWidth={strokeWidth} absoluteStrokeWidth {...props} />;
  };
}

export const IconDashboard = tune(LayoutGrid);
export const IconMatches = tune(CalendarDays);
export const IconPredictions = tune(ChartColumn);
export const IconTable = tune(ListOrdered);
export const IconTrophy = tune(Trophy);
export const IconTarget = tune(Target);
export const IconNews = tune(Newspaper);
export const IconCoach = tune(MessageSquare);
export const IconCrown = tune(Crown);
export const IconInfo = tune(Info);
export const IconSearch = tune(Search);
export const IconArrow = tune(ArrowRight);
export const IconArrowUp = tune(ArrowUpRight);
export const IconClock = tune(Clock);
export const IconChevron = tune(ChevronRight);
export const IconClose = tune(X);
export const IconMenu = tune(Menu);
export const IconScales = tune(Scale);
export const IconPulse = tune(Activity);
export const IconSpark = tune(Sparkles);
export const IconScan = tune(Radar);
export const IconBell = tune(Bell);
export const IconPlay = tune(Play);
export const IconBolt = tune(Zap);
export const IconSend = tune(Send);
export const IconDown = tune(ChevronDown);
export const IconSettings = tune(Settings);
export const IconCheck = tune(Check);
