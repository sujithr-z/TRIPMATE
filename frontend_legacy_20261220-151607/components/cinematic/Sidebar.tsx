'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/', label: 'New Trip', icon: '✦' },
  { href: '/dashboard', label: 'Dashboard', icon: '▦' },
  { href: '/trip/trip_001', label: 'Map Explorer', icon: '⌖' },
  { href: '/itinerary', label: 'Itinerary', icon: '☷' },
  { href: '/destinations', label: 'Destinations', icon: '◎' },
  { href: '/explorer-3d', label: '3D Exploration', icon: '◌' },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden h-full w-[214px] shrink-0 flex-col justify-between bg-[var(--plum)] px-3 py-5 text-[var(--cream)] md:flex">
      <div>
        <div className="mb-10 flex items-center gap-2 px-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--purple)] text-sm font-bold text-white shadow-lg shadow-purple-950/30">✈</span>
          <div className="leading-none">
            <div className="text-[17px] font-extrabold tracking-[-0.04em] text-white">TripMate</div>
            <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--cream)]/55">AI travel buddy</div>
          </div>
        </div>

        <div className="mb-3 px-3 text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--cream)]/35">Your journey</div>
        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-semibold transition-all ${
                  active
                    ? 'bg-[var(--purple)] text-white shadow-lg shadow-purple-950/25'
                    : 'text-[var(--cream)]/65 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className={`flex h-6 w-6 items-center justify-center rounded-lg text-[15px] ${active ? 'bg-white/15' : 'bg-white/[0.06] group-hover:bg-white/10'}`}>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div>
        <div className="mb-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--cream)]/45">TripMate AI</span>
            <span className="h-2 w-2 rounded-full bg-[var(--green)] shadow-[0_0_10px_var(--green)]" />
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--cream)]/70">Ask me anything about your next adventure.</p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/10 p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-base text-[var(--plum)]">✦</div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-white">Traveller</div>
            <div className="text-[10px] text-[var(--cream)]/55">Explorer account</div>
          </div>
          <span className="ml-auto text-xs text-[var(--cream)]/45">⋯</span>
        </div>
      </div>
    </aside>
  );
}
