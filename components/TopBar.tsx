import { SearchBar } from './Search';
import { LiveBell } from './LiveBell';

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
      <LiveBell />
    </div>
  );
}
