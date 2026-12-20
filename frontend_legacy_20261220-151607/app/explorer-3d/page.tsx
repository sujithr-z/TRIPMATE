'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppMenu } from '@/components/AppMenu';
import { GlobeCanvas } from '@/components/GlobeCanvas';
import { getDestination3D } from '@/services/api';
import type { Destination3DManifest } from '@/types/planner';

const PRESETS = ['kerala', 'goa', 'jaipur'];

const FALLBACK_MANIFESTS: Record<string, Destination3DManifest> = {
  kerala: {
    destination_id: 'kerala',
    name: 'Kerala',
    description: 'Backwaters, misty Western Ghats hills, and golden Malabar beaches.',
    stage: 'geospatial_mvp',
    verified: true,
    coordinates: { lat: 9.9312, lon: 76.2673 },
    viewpoints: [
      { id: 'kochi', name: 'Fort Kochi', lat: 9.9658, lon: 76.2421, altitude_m: 1800, pitch: -35 },
      { id: 'munnar', name: 'Munnar Tea Hills', lat: 10.0889, lon: 77.0595, altitude_m: 4500, pitch: -30 },
      { id: 'alleppey', name: 'Alleppey Backwaters', lat: 9.4981, lon: 76.3388, altitude_m: 2600, pitch: -40 },
    ],
    pois: [],
    scene_assets: {
      provider: 'cesium-geospatial',
      tileset_url: null,
      model_url: null,
      note: 'Stage-1 geospatial 3D view using real coordinates and curated viewpoints.',
    },
  },
  goa: {
    destination_id: 'goa',
    name: 'Goa',
    description: 'Sun-drenched coastline, Portuguese heritage, and vibrant beach culture.',
    stage: 'geospatial_mvp',
    verified: true,
    coordinates: { lat: 15.2993, lon: 74.124 },
    viewpoints: [
      { id: 'panaji', name: 'Panaji & Fontainhas', lat: 15.4909, lon: 73.8278, altitude_m: 2000, pitch: -35 },
      { id: 'baga', name: 'Baga & Calangute', lat: 15.5553, lon: 73.7517, altitude_m: 1800, pitch: -30 },
      { id: 'palolem', name: 'Palolem Bay', lat: 15.01, lon: 74.0232, altitude_m: 1600, pitch: -32 },
    ],
    pois: [],
    scene_assets: {
      provider: 'cesium-geospatial',
      tileset_url: null,
      model_url: null,
      note: 'Stage-1 geospatial 3D view using real coordinates and curated viewpoints.',
    },
  },
  jaipur: {
    destination_id: 'jaipur',
    name: 'Jaipur',
    description: "Rajasthan's Pink City of hilltop forts, palaces, and royal bazaars.",
    stage: 'geospatial_mvp',
    verified: true,
    coordinates: { lat: 26.9124, lon: 75.7873 },
    viewpoints: [
      { id: 'amer', name: 'Amber Fort', lat: 26.9855, lon: 75.8513, altitude_m: 1900, pitch: -30 },
      { id: 'hawa-mahal', name: 'Hawa Mahal', lat: 26.9239, lon: 75.8267, altitude_m: 1200, pitch: -40 },
    ],
    pois: [],
    scene_assets: {
      provider: 'cesium-geospatial',
      tileset_url: null,
      model_url: null,
      note: 'Stage-1 geospatial 3D view using real coordinates and curated viewpoints.',
    },
  },
};

function Explorer3DInner() {
  const params = useSearchParams();
  const initialDest = (params.get('destination') ?? 'kerala').toLowerCase();
  const [menuOpen, setMenuOpen] = useState(false);
  const [destId, setDestId] = useState(initialDest);
  const [manifest, setManifest] = useState<Destination3DManifest | null>(
    FALLBACK_MANIFESTS[initialDest] ?? FALLBACK_MANIFESTS.kerala
  );
  const [activeVp, setActiveVp] = useState(0);
  const [usingFallback, setUsingFallback] = useState(false);
  const cesiumTokenSet = Boolean(process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN);

  useEffect(() => {
    let active = true;
    setActiveVp(0);
    getDestination3D(destId)
      .then((data) => {
        if (!active) return;
        setManifest(data);
        setUsingFallback(false);
      })
      .catch(() => {
        if (!active) return;
        setManifest(FALLBACK_MANIFESTS[destId] ?? FALLBACK_MANIFESTS.kerala);
        setUsingFallback(true);
      });
    return () => {
      active = false;
    };
  }, [destId]);

  const currentVp = manifest?.viewpoints[activeVp] ?? null;

  return (
    <div id="app" style={{ minHeight: '100vh', padding: 18, overflowY: 'auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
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
          <h1 style={{ fontSize: 22, margin: 0 }}>3D Explorer</h1>
          <p style={{ fontSize: 12, margin: 0, color: 'var(--mut)' }}>
            Stage-1 Geospatial MVP · {cesiumTokenSet ? 'Cesium Ion token detected' : 'Interactive 3D Globe'}
          </p>
        </div>
      </header>

      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        {PRESETS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setDestId(id)}
            style={{
              padding: '7px 14px',
              borderRadius: 999,
              border: 'none',
              background: destId === id ? 'var(--leaf, #46b075)' : 'var(--card, #fff)',
              color: destId === id ? '#fff' : 'inherit',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
              textTransform: 'capitalize',
            }}
          >
            {id}
          </button>
        ))}
      </div>

      {/* 3D Viewport Card */}
      <div
        style={{
          position: 'relative',
          height: 300,
          borderRadius: 24,
          overflow: 'hidden',
          background: 'radial-gradient(circle at 50% 40%, #1d5d40, #0d2b20)',
          marginBottom: 14,
          boxShadow: '0 10px 30px rgba(0,0,0,0.22)',
        }}
      >
        <GlobeCanvas />
        {currentVp && (
          <div
            style={{
              position: 'absolute',
              left: 12,
              right: 12,
              bottom: 12,
              padding: '10px 14px',
              borderRadius: 16,
              background: 'rgba(10, 28, 20, 0.78)',
              color: '#fff',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 12,
            }}
          >
            <div>
              <strong style={{ fontSize: 14 }}>{currentVp.name}</strong>
              <div style={{ opacity: 0.8 }}>
                {currentVp.lat.toFixed(4)}°, {currentVp.lon.toFixed(4)}° · Alt {currentVp.altitude_m}m
              </div>
            </div>
            <span
              style={{
                padding: '3px 8px',
                borderRadius: 999,
                background: manifest?.verified ? '#2ecc71' : '#f39c12',
                color: '#062015',
                fontWeight: 700,
              }}
            >
              {manifest?.verified ? 'Verified coords' : 'Illustrative'}
            </span>
          </div>
        )}
      </div>

      {manifest && (
        <div
          style={{
            padding: 16,
            borderRadius: 18,
            background: 'var(--card, #fff)',
            boxShadow: '0 6px 20px rgba(0,0,0,0.08)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 18, margin: 0 }}>{manifest.name}</h2>
            {usingFallback && (
              <span style={{ fontSize: 11, color: 'var(--mut)' }}>Preset offline data</span>
            )}
          </div>
          <p style={{ fontSize: 13, lineHeight: 1.5, marginTop: 6, opacity: 0.85 }}>
            {manifest.description}
          </p>

          <h3 style={{ fontSize: 14, margin: '14px 0 8px' }}>Viewpoints</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {manifest.viewpoints.map((vp, idx) => (
              <button
                key={vp.id}
                type="button"
                onClick={() => setActiveVp(idx)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 12,
                  border: idx === activeVp ? '2px solid var(--leaf, #46b075)' : '1px solid rgba(20,51,35,0.16)',
                  background: 'transparent',
                  color: 'inherit',
                  fontSize: 13,
                  fontWeight: idx === activeVp ? 700 : 500,
                  cursor: 'pointer',
                }}
              >
                {vp.name}
              </button>
            ))}
          </div>

          {manifest.pois.length > 0 && (
            <>
              <h3 style={{ fontSize: 14, margin: '14px 0 8px' }}>Nearby POIs (OpenStreetMap)</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {manifest.pois.map((poi) => (
                  <div
                    key={poi.id}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 12,
                      background: 'rgba(116,198,122,0.12)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 13,
                    }}
                  >
                    <strong>{poi.name}</strong>
                    <span style={{ opacity: 0.7 }}>{poi.category}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <AppMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  );
}

export default function Explorer3DPage() {
  return (
    <Suspense fallback={<div id="app" style={{ padding: 24 }}>Loading 3D Explorer…</div>}>
      <Explorer3DInner />
    </Suspense>
  );
}
