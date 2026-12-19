'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/', label: 'New Trip', icon: '🏠' },
  { href: '/dashboard', label: 'Dashboard', icon: '📊' },
  { href: '/explorer-3d', label: 'Map Explorer', icon: '🗺️' },
  { href: '/itinerary', label: 'Itinerary', icon: '📅' },
  { href: '/destinations', label: 'Destinations', icon: '🧭' },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden h-full w-60 shrink-0 flex-col justify-between bg-[var(--plum)] px-4 py-5 text-[var(--cream)] md:flex">
      <div>
        <div className="mb-7 flex items-center gap-2 px-2">
          <span className="text-2xl font-bold tracking-tight">TripMate</span>
          <span className="text-lg">✈️</span>
        </div>

        <nav className="flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-white/15 text-white shadow-inner'
                    : 'text-[var(--cream)]/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--cream)] text-lg text-[var(--plum)]">
          🧳
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">Traveller</div>
          <div className="text-xs text-[var(--cream)]/70">TripMate AI</div>
        </div>
      </div>
    </aside>
  );
}
