'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getDestinationPhotos, getWeather } from '@/services/api';
import type { DayCard, DestinationPhoto, WeatherForecast } from '@/types/planner';

interface DestinationModalProps {
  day: DayCard | null;
  destination: string;
  onClose: () => void;
}

export function DestinationModal({ day, destination, onClose }: DestinationModalProps) {
  const [photos, setPhotos] = useState<DestinationPhoto[]>([]);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [summary, setSummary] = useState<string>('');
  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!day) return;
    let active = true;
    setLoading(true);
    setPhotos([]);
    setPhotoIdx(0);
    setSummary('');
    setWeather(null);

    const query = `${day.place_name} ${destination}`.trim();

    Promise.allSettled([getDestinationPhotos(query, 5), getWeather(day.place_name, 3)]).then(
      ([photosRes, weatherRes]) => {
        if (!active) return;
        if (photosRes.status === 'fulfilled') {
          setPhotos(photosRes.value.photos ?? []);
          setSummary(photosRes.value.summary?.extract ?? '');
        }
        if (weatherRes.status === 'fulfilled') {
          setWeather(weatherRes.value);
        }
        setLoading(false);
      }
    );

    return () => {
      active = false;
    };
  }, [day, destination]);

  if (!day) return null;

  const activePhoto = photos[photoIdx] ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Day ${day.day_number}: ${day.place_name}`}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(6, 20, 14, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 440,
          maxHeight: '88vh',
          overflowY: 'auto',
          borderRadius: 24,
          background: 'var(--card, #ffffff)',
          color: 'var(--ink, #143323)',
          boxShadow: '0 20px 50px rgba(0,0,0,0.28)',
        }}
      >
        {/* Photo Carousel Header */}
        <div
          style={{
            position: 'relative',
            height: 200,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            overflow: 'hidden',
            background: `linear-gradient(135deg, ${day.colors[0]}, ${day.colors[1]})`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {activePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activePhoto.url}
              alt={activePhoto.title || day.place_name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <span style={{ fontSize: 64 }} aria-hidden="true">{day.emoji}</span>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              width: 34,
              height: 34,
              borderRadius: 999,
              border: 'none',
              background: 'rgba(0,0,0,0.48)',
              color: '#fff',
              fontSize: 16,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 32,
                  height: 32,
                  borderRadius: 999,
                  border: 'none',
                  background: 'rgba(0,0,0,0.45)',
                  color: '#fff',
                  cursor: 'pointer',
                }}
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 32,
                  height: 32,
                  borderRadius: 999,
                  border: 'none',
                  background: 'rgba(0,0,0,0.45)',
                  color: '#fff',
                  cursor: 'pointer',
                }}
              >
                ›
              </button>
              <div
                style={{
                  position: 'absolute',
                  bottom: 10,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  gap: 6,
                }}
              >
                {photos.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Photo ${idx + 1}`}
                    onClick={() => setPhotoIdx(idx)}
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 999,
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      background: idx === photoIdx ? '#fff' : 'rgba(255,255,255,0.45)',
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Body */}
        <div style={{ padding: 18 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--leaf, #3f9c60)', textTransform: 'uppercase' }}>
            Day {day.day_number}
          </div>
          <h3 style={{ fontSize: 22, margin: '4px 0 8px' }}>{day.place_name}</h3>
          <p style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.9 }}>{day.description}</p>

          {loading && (
            <p style={{ fontSize: 13, marginTop: 12, opacity: 0.65 }}>
              Loading live photos &amp; weather…
            </p>
          )}

          {summary && (
            <p style={{ fontSize: 13, marginTop: 10, lineHeight: 1.5, opacity: 0.78 }}>
              {summary.slice(0, 220)}
              {summary.length > 220 ? '…' : ''}
            </p>
          )}

          {/* Weather Card */}
          {weather && (
            <div
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 16,
                background: 'rgba(116, 198, 122, 0.14)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 14 }}>
                  {weather.current.emoji} {weather.current.condition}
                </strong>
                <span style={{ fontSize: 18, fontWeight: 800 }}>
                  {weather.current.temperature_c != null ? `${Math.round(weather.current.temperature_c)}°C` : '—'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
                {weather.daily.slice(0, 3).map((d) => (
                  <div
                    key={d.date}
                    style={{
                      flex: '1 0 80px',
                      padding: '6px 8px',
                      borderRadius: 10,
                      background: 'rgba(255,255,255,0.55)',
                      color: '#143323',
                      fontSize: 12,
                      textAlign: 'center',
                    }}
                  >
                    <div>{d.date.slice(5)}</div>
                    <div style={{ fontSize: 16 }}>{d.emoji}</div>
                    <div>
                      {d.temp_max_c != null ? `${Math.round(d.temp_max_c)}°` : '—'} /{' '}
                      {d.temp_min_c != null ? `${Math.round(d.temp_min_c)}°` : '—'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <Link
              href={`/explorer-3d?destination=${encodeURIComponent(destination || day.place_name)}`}
              style={{
                flex: 1,
                textAlign: 'center',
                padding: '11px 14px',
                borderRadius: 999,
                background: 'var(--leaf, #46b075)',
                color: '#fff',
                fontWeight: 700,
                fontSize: 14,
                textDecoration: 'none',
              }}
            >
              🌍 Explore in 3D
            </Link>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '11px 16px',
                borderRadius: 999,
                border: '1px solid rgba(20,51,35,0.2)',
                background: 'transparent',
                color: 'inherit',
                fontWeight: 600,
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
