'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { IconSearch } from './icons';

/** Search jumps to the Matches page with a team filter applied. The filtering
 *  itself happens there, against fixtures already fetched on the server. */
export function SearchBar() {
  const router = useRouter();
  const [value, setValue] = useState('');

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        const query = value.trim();
        router.push(query ? `/matches?q=${encodeURIComponent(query)}` : '/matches');
      }}
      className="relative mx-auto w-full max-w-xl"
    >
      <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-faint" />
      <input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search for a team or competition…"
        aria-label="Search for a team or competition"
        className="focus-ring w-full rounded-[12px] border border-line bg-white/[0.025] py-2.5 pl-11 pr-4 text-[13.5px] text-chalk placeholder:text-faint"
      />
    </form>
  );
}
