'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Sidebar } from '@/components/cinematic/Sidebar';
import { FALLBACK_KERALA_PLANS } from '@/services/fallbackPlans';

export default function ItineraryPage() {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const activePlan = FALLBACK_KERALA_PLANS[selectedIndex] ?? FALLBACK_KERALA_PLANS[0];

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[var(--plum-dark)] text-[var(--cream)]">
      <Sidebar />

      <main className="flex-1 overflow-y-auto px-5 py-6 md:px-10 md:py-8">
        <div className="mx-auto max-w-5xl">
          <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
                Kerala Itinerary
              </h1>
              <p className="mt-1 text-xs font-medium text-[var(--cream)]/70">
                Preview plans · click any stop to open the interactive 3D map
              </p>
            </div>
            <Link
              href="/trip/trip_001"
              className="rounded-full bg-[var(--cream)] px-5 py-2.5 text-sm font-bold text-[var(--ink)] shadow-lg transition-transform hover:scale-[1.02]"
            >
              Open Map Explorer →
            </Link>
          </header>

          {/* Plan selector tabs */}
          <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-3">
            {FALLBACK_KERALA_PLANS.map((plan, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className={`rounded-3xl p-4 text-left shadow-xl transition-all ${
                    active
                      ? 'bg-[var(--cream)] text-[var(--ink)] ring-2 ring-[var(--day-1)]'
                      : 'bg-[var(--plum)]/80 text-[var(--cream)] hover:bg-[var(--plum)]'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wide opacity-70">
                    Plan {idx + 1} · {plan.days.length} days
                  </div>
                  <div className="mt-1 text-base font-bold">{plan.title}</div>
                  <div className={`mt-1 text-xs ${active ? 'text-[var(--mut)]' : 'text-[var(--cream)]/75'}`}>
                    {plan.summary}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active plan timeline */}
          <div className="flex flex-col gap-3">
            {activePlan.days.map((day) => (
              <div
                key={day.day_number}
                className="flex flex-col gap-4 rounded-3xl bg-[var(--cream)] p-5 text-[var(--ink)] shadow-2xl sm:flex-row sm:items-center"
              >
                <div
                  className="flex h-20 w-full shrink-0 items-center justify-center rounded-2xl text-4xl text-white shadow-inner sm:w-24"
                  style={{
                    background: `linear-gradient(135deg, ${day.colors[0]}, ${day.colors[1]})`,
                  }}
                >
                  {day.emoji}
                </div>
                <div className="min-w-0 flex-1">
                  <span
                    className="inline-block rounded-full px-3 py-0.5 text-[11px] font-bold text-white"
                    style={{ backgroundColor: day.colors[0] }}
                  >
                    Day {day.day_number}
                  </span>
                  <h2 className="mt-1.5 text-lg font-bold">{day.place_name}</h2>
                  <p className="mt-0.5 text-sm text-[var(--mut)]">{day.description}</p>
                </div>
                <Link
                  href="/trip/trip_001"
                  className="shrink-0 rounded-full bg-[var(--plum)] px-4 py-2 text-center text-xs font-bold text-white shadow transition-transform hover:scale-[1.02]"
                >
                  View in 3D
                </Link>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
