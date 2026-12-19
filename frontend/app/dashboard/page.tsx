'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AppMenu } from '@/components/AppMenu';
import { deleteTrip, listTrips } from '@/services/api';
import type { SavedTrip } from '@/types/planner';

const LOCAL_KEY = 'tripmate-saved-trips';

export default function DashboardPage() {
  const [menuOpen, setMenuOpen] = useState(false);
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
    <div id="app" style={{ minHeight: '100vh', padding: 18, overflowY: 'auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            aria-label="Menu"
            onClick={() => setMenuOpen(true)}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              border: '1px solid rgba(20,51,35,0.16)',
              background: 'var(--card, #fff)',
              color: 'inherit',
              cursor: 'pointer',
              fontSize: 18,
            }}
          >
            ☰
          </button>
          <div>
            <h1 style={{ fontSize: 22, margin: 0 }}>Saved Trips</h1>
            <p style={{ fontSize: 12, margin: 0, color: 'var(--mut, #4d6b58)' }}>
              {offline ? 'Offline mode (showing browser storage)' : 'Synced with TripMate API'}
            </p>
          </div>
        </div>
        <Link
          href="/planner"
          style={{
            padding: '8px 14px',
            borderRadius: 999,
            background: 'var(--leaf, #46b075)',
            color: '#fff',
            fontWeight: 700,
            fontSize: 13,
            textDecoration: 'none',
          }}
        >
          + New Trip
        </Link>
      </header>

      {loading && <p style={{ color: 'var(--mut)' }}>Loading your trips…</p>}

      {!loading && trips.length === 0 && (
        <div
          style={{
            padding: 28,
            borderRadius: 20,
            background: 'var(--card, #fff)',
            textAlign: 'center',
            boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
          }}
        >
          <div style={{ fontSize: 40, marginBottom: 8 }}>🧳</div>
          <h2 style={{ fontSize: 18, margin: '0 0 6px' }}>No saved trips yet</h2>
          <p style={{ fontSize: 14, color: 'var(--mut)', marginBottom: 16 }}>
            Chat with Hero to generate a tailored itinerary and save it here.
          </p>
          <Link
            href="/planner"
            style={{
              display: 'inline-block',
              padding: '10px 18px',
              borderRadius: 999,
              background: 'var(--leaf, #46b075)',
              color: '#fff',
              fontWeight: 700,
              fontSize: 14,
              textDecoration: 'none',
            }}
          >
            Start Planning
          </Link>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {trips.map((trip) => (
          <article
            key={trip.trip_id}
            style={{
              padding: 16,
              borderRadius: 18,
              background: 'var(--card, #fff)',
              boxShadow: '0 6px 20px rgba(0,0,0,0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div>
                <h2 style={{ fontSize: 17, margin: 0 }}>{trip.title}</h2>
                <p style={{ fontSize: 13, margin: '4px 0 0', color: 'var(--mut)' }}>
                  {trip.trip_request.destination ?? 'Destination'} ·{' '}
                  {trip.trip_request.duration_days ?? '?'} days ·{' '}
                  {trip.trip_request.budget ? `₹${trip.trip_request.budget}` : 'Flexible budget'} ·{' '}
                  {trip.trip_request.travel_style ?? 'custom'}
                </p>
              </div>
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  background: 'rgba(116,198,122,0.2)',
                  textTransform: 'uppercase',
                }}
              >
                {trip.status}
              </span>
            </div>

            {trip.selected_plan && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {trip.selected_plan.days.slice(0, 4).map((d) => (
                  <span
                    key={d.day_number}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 999,
                      fontSize: 12,
                      background: 'rgba(20,51,35,0.07)',
                    }}
                  >
                    {d.emoji} D{d.day_number}: {d.place_name}
                  </span>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <Link
                href={`/explorer-3d?destination=${encodeURIComponent(trip.trip_request.destination ?? 'kerala')}`}
                style={{
                  flex: 1,
                  textAlign: 'center',
                  padding: '8px 12px',
                  borderRadius: 999,
                  background: 'var(--leaf, #46b075)',
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                🌍 Explore 3D
              </Link>
              <button
                type="button"
                onClick={() => void handleDelete(trip.trip_id)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 999,
                  border: '1px solid rgba(200,50,50,0.3)',
                  background: 'transparent',
                  color: '#c0392b',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>

      <AppMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  );
}
