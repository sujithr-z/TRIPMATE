'use client';

export type MapEngineMode = 'maplibre' | 'terrain3d' | 'cinematic3d';

interface MapModeSwitcherProps {
  mode: MapEngineMode;
  onChange: (mode: MapEngineMode) => void;
}

const MODES: { key: MapEngineMode; label: string; title: string; emoji: string }[] = [
  {
    key: 'maplibre',
    label: 'Map',
    title: 'Fast 2D/2.5D MapLibre GL JS view (default, zero Cesium quota)',
    emoji: '🗺️',
  },
  {
    key: 'terrain3d',
    label: '3D',
    title: 'Cesium World Terrain + OSM Buildings (Cesium ion streaming)',
    emoji: '🏙️',
  },
  {
    key: 'cinematic3d',
    label: 'Cinematic',
    title: 'Google Photorealistic 3D Tiles via Cesium ion (1 root tile per session)',
    emoji: '✨',
  },
];

export function MapModeSwitcher({ mode, onChange }: MapModeSwitcherProps) {
  return (
    <div
      role="tablist"
      aria-label="Map view mode"
      className="flex items-center gap-0.5 rounded-full bg-[#26101c]/90 p-1 text-[11px] font-semibold text-white shadow-xl ring-1 ring-white/15 backdrop-blur-md"
    >
      {MODES.map((m) => {
        const active = mode === m.key;
        return (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={active}
            title={m.title}
            onClick={() => onChange(m.key)}
            className={`flex items-center gap-1 rounded-full px-3 py-1.5 transition-colors ${
              active ? 'bg-[var(--cream)] text-[var(--ink)] shadow' : 'hover:bg-white/15'
            }`}
          >
            <span>{m.emoji}</span>
            <span>{m.label}</span>
          </button>
        );
      })}
    </div>
  );
}
