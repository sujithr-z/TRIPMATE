'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import type { DayCard } from '@/types/planner';

interface DayDetailsPanelProps {
  day: DayCard;
  destination: string;
  onClose: () => void;
  onOpen3D?: () => void;
}

type TabKey = 'places' | 'plan' | 'stay' | 'tips';

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: 'places', label: 'Places', icon: '🏛️' },
  { key: 'plan', label: 'Plan', icon: '🕒' },
  { key: 'stay', label: 'Stay', icon: '🛏️' },
  { key: 'tips', label: 'Tips', icon: '✨' },
];

export function DayDetailsPanel({ day, destination, onClose, onOpen3D }: DayDetailsPanelProps) {
  const [tab, setTab] = useState<TabKey>('places');

  const schedule = [
    { time: '09:00 AM', label: `Arrive at ${day.place_name}` },
    { time: '10:30 AM', label: day.description },
    { time: '01:00 PM', label: 'Lunch at a local café' },
    { time: '03:30 PM', label: 'Guided walk & photo stops' },
    { time: '06:00 PM', label: 'Sunset viewpoint & evening stroll' },
  ];

  return (
    <motion.div
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 40, opacity: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-full w-full flex-col overflow-hidden rounded-[24px] border border-white/40 bg-[var(--soft-ivory)] text-[var(--ink)] shadow-[0_24px_60px_rgba(28,13,24,0.28)] md:w-[360px]"
    >
      {/* Header */}
      <div className="flex items-start justify-between px-5 pb-2 pt-5">
        <div>
          <h3 className="text-lg font-bold">
            Day {day.day_number} · {day.place_name}
          </h3>
          <p className="text-xs text-[var(--mut)]">
            {day.place_name}, {destination}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close day details"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--cream-muted)] text-sm font-bold text-[var(--ink)] hover:bg-[var(--plum)] hover:text-white"
        >
          ✕
        </button>
      </div>

      {/* Hero Card Visual */}
      <div className="px-5">
        <div
          className="relative flex h-40 w-full items-end overflow-hidden rounded-[18px] p-3 text-white shadow-md"
          style={{
            background: `linear-gradient(135deg, ${day.colors[0]}, ${day.colors[1]})`,
          }}
        >
          <span className="absolute right-4 top-3 text-5xl opacity-90 drop-shadow-md">
            {day.emoji}
          </span>
          <div className="relative rounded-xl bg-black/30 px-3 py-1.5 backdrop-blur-sm">
            <div className="text-xs font-semibold">{day.place_name}</div>
            <div className="text-[11px] opacity-90">{day.description}</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-4 flex gap-1 border-b border-[var(--cream-muted)] px-5">
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`relative flex flex-1 flex-col items-center gap-0.5 pb-2.5 text-xs font-medium transition-colors ${
                    active ? 'text-[var(--purple)]' : 'text-[var(--mut)] hover:text-[var(--ink)]'
              }`}
            >
              <span>{t.icon}</span>
              <span>{t.label}</span>
              {active && (
                <motion.div
                  layoutId="dayTabIndicator"
                  className="absolute bottom-0 left-1 right-1 h-0.5 rounded-full bg-[var(--purple)]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 text-sm">
        {tab === 'places' && (
          <div className="flex flex-col gap-2.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--mut)]">
              Top Places to Visit
            </div>
            {[day.place_name, `${day.place_name} Viewpoint`, 'Local Heritage Market'].map(
              (place, idx) => (
                <div
                  key={place}
                  className="flex items-center gap-3 rounded-2xl bg-[var(--cream-card)] p-2.5 shadow-sm"
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl"
                    style={{
                      background: `linear-gradient(135deg, ${day.colors[0]}, ${day.colors[1]})`,
                    }}
                  >
                    {idx === 0 ? day.emoji : idx === 1 ? '🌅' : '🛍️'}
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{place}</div>
                    <div className="text-xs text-[var(--mut)]">
                      {idx === 0 ? day.description : 'Recommended stop nearby'}
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {tab === 'plan' && (
          <div className="flex flex-col gap-3">
            {schedule.map((item) => (
              <div key={item.time} className="flex items-start gap-3">
                <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--day-1)]" />
                <div>
                  <div className="text-xs font-bold text-[var(--day-1)]">{item.time}</div>
                  <div className="text-sm text-[var(--ink)]">{item.label}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'stay' && (
          <div className="flex flex-col gap-2.5 text-sm text-[var(--mut)]">
            <div className="rounded-2xl bg-[var(--cream-card)] p-3 text-[var(--ink)] shadow-sm">
              <div className="font-semibold">Boutique Eco Stay · {day.place_name}</div>
              <div className="mt-0.5 text-xs text-[var(--mut)]">
                Close to main sights · Great for budget-friendly comfort
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--cream-card)] p-3 text-[var(--ink)] shadow-sm">
              <div className="font-semibold">Heritage Guesthouse</div>
              <div className="mt-0.5 text-xs text-[var(--mut)]">
                Local breakfast included · Walking distance to sunset spot
              </div>
            </div>
          </div>
        )}

        {tab === 'tips' && (
          <ul className="flex flex-col gap-2 text-xs text-[var(--ink)]">
            <li className="rounded-xl bg-[var(--cream-card)] p-2.5 shadow-sm">
              💧 Carry water and light cotton clothes for daytime walks.
            </li>
            <li className="rounded-xl bg-[var(--cream-card)] p-2.5 shadow-sm">
              📸 Golden hour around 5:30 PM gives the best coastal views.
            </li>
            <li className="rounded-xl bg-[var(--cream-card)] p-2.5 shadow-sm">
              🚗 Check live traffic before heading between stops.
            </li>
          </ul>
        )}
      </div>

      {/* Footer CTA */}
      <div className="border-t border-[var(--cream-muted)] p-4">
        {onOpen3D ? (
          <button
            type="button"
            onClick={onOpen3D}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--plum)] py-3 text-sm font-semibold text-white shadow-md transition-transform hover:scale-[1.01] active:scale-[0.99]"
          >
            <span>Explore in 3D</span>
            <span>→</span>
          </button>
        ) : (
          <Link
            href="/explorer-3d"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--plum)] py-3 text-sm font-semibold text-white shadow-md transition-transform hover:scale-[1.01] active:scale-[0.99]"
          >
            <span>Explore in 3D</span>
            <span>→</span>
          </Link>
        )}
      </div>
    </motion.div>
  );
}
