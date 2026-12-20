'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Sidebar } from '@/components/cinematic/Sidebar';
import { deleteTrip, listTrips } from '@/services/api';
import type { SavedTrip } from '@/types/planner';

const LOCAL_KEY = 'tripmate-saved-trips';

export default function DashboardPage() {
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const loadTrips = async () => {
    setLoading(true);
    try {
      const apiTrips = await listTrips();
      setTrips(apiTrips);
      setOffline(false);
    } catch {
      const local = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]') as SavedTrip[];
      setTrips(local);
      setOffline(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTrips();
  }, []);

  const handleDelete = async (tripId: string) => {
    if (offline || tripId.startsWith('local_')) {
      const next = trips.filter((t) => t.trip_id !== tripId);
      setTrips(next);
      localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
      return;
    }
    try {
      await deleteTrip(tripId);
      setTrips((prev) => prev.filter((t) => t.trip_id !== tripId));
    } catch {
      // Keep list unchanged on failure
    }
  };

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[var(--plum-dark)] text-[var(--cream)]">
      <Sidebar />

      <main className="flex-1 overflow-y-auto px-5 py-6 md:px-10 md:py-8">
        <div className="mx-auto max-w-5xl">
          <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
                Saved Trips
              </h1>
              <p className="mt-1 text-xs font-medium text-[var(--cream)]/70">
                {offline ? 'Offline mode · showing browser storage' : 'Synced with TripMate API'}
              </p>
            </div>
            <Link
              href="/"
              className="rounded-full bg-[var(--cream)] px-5 py-2.5 text-sm font-bold text-[var(--ink)] shadow-lg transition-transform hover:scale-[1.02]"
            >
              + New Trip
            </Link>
          </header>

          {loading && (
            <div className="rounded-3xl bg-[var(--cream)]/10 p-6 text-sm text-[var(--cream)]/80">
              Loading your trips…
            </div>
          )}

          {!loading && trips.length === 0 && (
            <div className="rounded-3xl bg-[var(--cream)] p-10 text-center text-[var(--ink)] shadow-2xl">
              <div className="mb-3 text-5xl">🧳</div>
              <h2 className="text-xl font-bold">No saved trips yet</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[var(--mut)]">
                Chat with TripMate AI to generate a tailored itinerary, explore it on the 3D map,
                and save it here.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href="/"
                  className="rounded-full bg-[var(--plum)] px-6 py-2.5 text-sm font-semibold text-white shadow-md transition-transform hover:scale-[1.02]"
                >
                  Start Planning
                </Link>
                <Link
                  href="/trip/trip_001"
                  className="rounded-full bg-[var(--cream-muted)] px-6 py-2.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-white"
                >
                  Open Kerala Demo Map
                </Link>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {trips.map((trip) => (
              <article
                key={trip.trip_id}
                className="flex flex-col gap-3 rounded-3xl bg-[var(--cream)] p-5 text-[var(--ink)] shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold">{trip.title}</h2>
                    <p className="mt-0.5 text-xs text-[var(--mut)]">
                      {trip.trip_request.destination ?? 'Destination'} ·{' '}
                      {trip.trip_request.duration_days ?? '?'} days ·{' '}
                      {trip.trip_request.budget ? `₹${trip.trip_request.budget}` : 'Flexible budget'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[var(--plum)]/10 px-3 py-1 text-[11px] font-bold uppercase text-[var(--plum)]">
                    {trip.status}
                  </span>
                </div>

                {trip.selected_plan && (
                  <div className="flex flex-wrap gap-1.5">
                    {trip.selected_plan.days.slice(0, 4).map((d) => (
                      <span
                        key={d.day_number}
                        className="rounded-full bg-[var(--cream-muted)] px-2.5 py-1 text-xs font-medium text-[var(--ink)]"
                      >
                        {d.emoji} D{d.day_number}: {d.place_name}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-auto flex gap-2 pt-2">
                  <Link
                    href={`/trip/${encodeURIComponent(trip.trip_id)}`}
                    className="flex-1 rounded-full bg-[var(--plum)] py-2 text-center text-xs font-bold text-white shadow transition-transform hover:scale-[1.01]"
                  >
                    Open Map &amp; 3D
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleDelete(trip.trip_id)}
                    className="rounded-full border border-red-300 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
