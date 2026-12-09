import type { ReactNode } from 'react';
import { MobileHeader, Sidebar, TabBar } from '@/components/Nav';
import { SearchBar } from '@/components/Search';
import { Footer } from '@/components/Footer';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 flex min-h-svh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <div className="sticky top-0 z-20 hidden border-b border-line bg-ink/80 px-6 py-3.5 backdrop-blur-xl lg:block">
          <SearchBar />
        </div>
        <main className="mx-auto w-full max-w-shell flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10">
          {children}
        </main>
        <Footer />
      </div>
      <TabBar />
    </div>
  );
}
