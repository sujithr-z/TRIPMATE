'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { Sidebar } from '@/components/cinematic/Sidebar';
import { getWeather, searchDestinations } from '@/services/api';
import type { DestinationResult, WeatherForecast } from '@/types/planner';

const QUICK_PICKS = ['Kerala', 'Goa', 'Jaipur', 'Manali', 'Varanasi', 'Kochi'];

export default function DestinationsPage() {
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
    <div className="flex h-dvh w-screen overflow-hidden bg-[var(--plum-dark)] text-[var(--cream)]">
      <Sidebar />

      <main className="flex-1 overflow-y-auto px-5 py-6 md:px-10 md:py-8">
        <div className="mx-auto max-w-5xl">
          <header className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
              Destinations
            </h1>
            <p className="mt-1 text-xs font-medium text-[var(--cream)]/70">
              Amazon Location · Wikimedia · Open-Meteo
            </p>
          </header>

          <form onSubmit={handleSubmit} className="mb-4 flex gap-2">
            <input
              id="destination-search"
              name="destination"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a city, beach, or state…"
              aria-label="Search destinations"
              className="flex-1 rounded-full bg-[var(--cream)] px-5 py-3 text-sm text-[var(--ink)] shadow-lg outline-none placeholder:text-[var(--mut)]"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-full bg-[var(--plum-soft)] px-6 py-3 text-sm font-bold text-white shadow-lg ring-1 ring-white/15 transition-colors hover:bg-[var(--day-1)] disabled:opacity-50"
            >
              {loading ? 'Searching…' : 'Search'}
            </button>
          </form>

          <div className="mb-6 flex flex-wrap gap-2">
            {QUICK_PICKS.map((pick) => (
              <button
                key={pick}
                type="button"
                onClick={() => {
                  setQuery(pick);
                  void runSearch(pick);
                }}
                className="rounded-full bg-[var(--cream)] px-4 py-1.5 text-xs font-semibold text-[var(--ink)] shadow transition-transform hover:scale-[1.03] hover:bg-white"
              >
                {pick}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-5 rounded-2xl bg-red-500/15 px-4 py-3 text-sm text-red-200 ring-1 ring-red-400/30">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {results.map((item) => {
              const w = weatherMap[item.id];
              return (
                <article
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-3xl bg-[var(--cream)] text-[var(--ink)] shadow-2xl"
                >
                  {item.thumbnail_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.thumbnail_url}
                      alt={item.name}
                      className="h-40 w-full object-cover"
                    />
                  )}
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-bold">{item.name}</h2>
                        <p className="text-[11px] text-[var(--mut)]">
                          {item.label} · {item.source}
                        </p>
                      </div>
                      {w && (
                        <span className="rounded-full bg-[var(--plum)]/10 px-2.5 py-1 text-xs font-bold text-[var(--plum)]">
                          {w.current.emoji}{' '}
                          {w.current.temperature_c != null
                            ? `${Math.round(w.current.temperature_c)}°C`
                            : '—'}
                        </span>
                      )}
                    </div>

                    {item.summary && (
                      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--mut)]">
                        {item.summary}
                      </p>
                    )}

                    <div className="mt-auto flex gap-2 pt-4">
                      <Link
                        href={`/?destination=${encodeURIComponent(item.name)}`}
                        className="flex-1 rounded-full bg-[var(--plum)] py-2 text-center text-xs font-bold text-white shadow"
                      >
                        Plan Trip
                      </Link>
                      <Link
                        href={`/trip/trip_001`}
                        className="flex-1 rounded-full bg-[var(--cream-muted)] py-2 text-center text-xs font-semibold text-[var(--ink)]"
                      >
                        Map &amp; 3D
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
