'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { AppMenu } from '@/components/AppMenu';
import { getWeather, searchDestinations } from '@/services/api';
import type { DestinationResult, WeatherForecast } from '@/types/planner';

const QUICK_PICKS = ['Kerala', 'Goa', 'Jaipur', 'Manali', 'Varanasi', 'Kochi'];

export default function DestinationsPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<DestinationResult[]>([]);
  const [weatherMap, setWeatherMap] = useState<Record<string, WeatherForecast>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setResults([]);
    try {
      const items = await searchDestinations(trimmed, 6);
      setResults(items);
      if (items[0]) {
        try {
          const w = await getWeather(items[0].name, 3);
          setWeatherMap((prev) => ({ ...prev, [items[0].id]: w }));
        } catch {
          // Optional weather badge
        }
      }
    } catch {
      setError('Could not reach the destination search API. Make sure the backend is running on port 8000.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  return (
    <div id="app" style={{ minHeight: '100vh', padding: 18, overflowY: 'auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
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
          <h1 style={{ fontSize: 22, margin: 0 }}>Destinations</h1>
          <p style={{ fontSize: 12, margin: 0, color: 'var(--mut)' }}>
            Amazon Location · Wikimedia · Open-Meteo
          </p>
        </div>
      </header>

      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a city, beach, or state…"
          aria-label="Search destinations"
          style={{
            flex: 1,
            padding: '12px 16px',
            borderRadius: 999,
            border: '1px solid rgba(20,51,35,0.18)',
            background: 'var(--card, #fff)',
            color: 'inherit',
            fontSize: 14,
          }}
        />
        <button
          type="submit"
          disabled={loading}
          style={{
            padding: '12px 18px',
            borderRadius: 999,
            border: 'none',
            background: 'var(--leaf, #46b075)',
            color: '#fff',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {loading ? '…' : 'Search'}
        </button>
      </form>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {QUICK_PICKS.map((pick) => (
          <button
            key={pick}
            type="button"
            onClick={() => {
              setQuery(pick);
              void runSearch(pick);
            }}
            style={{
              padding: '6px 12px',
              borderRadius: 999,
              border: '1px solid rgba(20,51,35,0.16)',
              background: 'var(--card, #fff)',
              color: 'inherit',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            {pick}
          </button>
        ))}
      </div>

      {error && (
        <div
          style={{
            padding: 14,
            borderRadius: 14,
            background: 'rgba(220,70,70,0.1)',
            color: '#a32929',
            fontSize: 13,
            marginBottom: 14,
          }}
        >
          {error}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {results.map((item) => {
          const w = weatherMap[item.id];
          return (
            <article
              key={item.id}
              style={{
                borderRadius: 18,
                overflow: 'hidden',
                background: 'var(--card, #fff)',
                boxShadow: '0 6px 20px rgba(0,0,0,0.08)',
              }}
            >
              {item.thumbnail_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.thumbnail_url}
                  alt={item.name}
                  style={{ width: '100%', height: 150, objectFit: 'cover' }}
                />
              )}
              <div style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <div>
                    <h2 style={{ fontSize: 18, margin: 0 }}>{item.name}</h2>
                    <p style={{ fontSize: 12, margin: '2px 0 0', color: 'var(--mut)' }}>
                      {item.label} · {item.source}
                    </p>
                  </div>
                  {w && (
                    <span
                      style={{
                        alignSelf: 'flex-start',
                        padding: '4px 10px',
                        borderRadius: 999,
                        background: 'rgba(116,198,122,0.18)',
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      {w.current.emoji}{' '}
                      {w.current.temperature_c != null ? `${Math.round(w.current.temperature_c)}°C` : '—'}
                    </span>
                  )}
                </div>

                {item.summary && (
                  <p style={{ fontSize: 13, lineHeight: 1.5, marginTop: 8, opacity: 0.85 }}>
                    {item.summary.slice(0, 200)}
                    {item.summary.length > 200 ? '…' : ''}
                  </p>
                )}

                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <Link
                    href={`/planner?destination=${encodeURIComponent(item.name)}`}
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      padding: '9px 12px',
                      borderRadius: 999,
                      background: 'var(--leaf, #46b075)',
                      color: '#fff',
                      fontSize: 13,
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    Plan Trip
                  </Link>
                  <Link
                    href={`/explorer-3d?destination=${encodeURIComponent(item.name.toLowerCase())}`}
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      padding: '9px 12px',
                      borderRadius: 999,
                      border: '1px solid rgba(20,51,35,0.2)',
                      color: 'inherit',
                      fontSize: 13,
                      fontWeight: 600,
                      textDecoration: 'none',
                    }}
                  >
                    🌍 3D View
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <AppMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  );
}
