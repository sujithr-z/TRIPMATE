'use client';

import { useCallback, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Sidebar } from '@/components/cinematic/Sidebar';
import { DayDetailsPanel } from '@/components/cinematic/DayDetailsPanel';
import { MapModeSwitcher, type MapEngineMode } from '@/components/MapModeSwitcher';
import { RoutePlaybackControls } from '@/components/RoutePlaybackControls';
import { MapView, type ProjectedPoint } from '@/map/MapView';

const CesiumMap = dynamic(() => import('@/components/CesiumMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#120912] text-sm font-medium text-white/80">
      Loading 3D engine…
    </div>
  ),
});
import { MAP_STYLES, type MapStyleKey } from '@/map/mapStyles';
import { HeroCharacter } from '@/three/HeroCharacter';
import { type HeroState } from '@/three/HeroAnimation';
import { DestinationScene } from '@/three/DestinationScene';
import { MiniDioramaPip } from '@/three/MiniDioramaPip';
import type { RouteSegment, TripMapData } from '@/geography/coordinates';
import { buildResampledRoute } from '@/geography/routeAnimation';
import { DWELL_BASE_MS, useRoutePlayback } from '@/hooks/useRoutePlayback';

const DEMO_KERALA_TRIP: TripMapData = {
  trip_id: 'trip_001',
  destination: 'Kerala',
  days: [
    {
      day: 1,
      place: 'Kochi',
      coordinates: [76.2673, 9.9312],
      color: '#6b4fa8',
      description: 'Fort Kochi, Chinese fishing nets & street art',
      emoji: '🏛️',
    },
    {
      day: 2,
      place: 'Varkala',
      coordinates: [76.7163, 8.7379],
      color: '#2c6eb5',
      description: 'Laterite cliffs, cafés & golden sunset beach',
      emoji: '🌅',
    },
    {
      day: 3,
      place: 'Alleppey',
      coordinates: [76.3388, 9.4981],
      color: '#2d8a64',
      description: 'Peaceful houseboat cruise on the backwaters',
      emoji: '🛶',
    },
  ],
};

export default function TripDualEnginePage() {
  const [activeDay, setActiveDay] = useState<number | null>(1);
  const [heroPt, setHeroPt] = useState<ProjectedPoint>({ x: 0, y: 0, visible: false });
  const [heroState, setHeroState] = useState<HeroState>('idle');
  const [routes, setRoutes] = useState<RouteSegment[]>([]);
  const [styleKey, setStyleKey] = useState<MapStyleKey>('mt-hybrid');
  const [terrain3D, setTerrain3D] = useState(true);
  const [fitSignal, setFitSignal] = useState(0);
  const [show3D, setShow3D] = useState(false);
  const [mapMode, setMapMode] = useState<MapEngineMode>('maplibre');

  const resampledRoute = useMemo(
    () => buildResampledRoute(routes, DEMO_KERALA_TRIP.days),
    [routes]
  );
  const playback = useRoutePlayback(resampledRoute);

  const handleMapModeChange = useCallback((next: MapEngineMode) => {
    setMapMode(next);
  }, []);

  const effectiveActiveDay =
    playback.playing || playback.phase === 'dwell' ? playback.activeDay : activeDay;
  const selectedDayObj =
    effectiveActiveDay !== null
      ? DEMO_KERALA_TRIP.days.find((d) => d.day === effectiveActiveDay) ?? null
      : null;

  const dwellingDayObj =
    playback.phase === 'dwell' && playback.dwellingDay !== null
      ? DEMO_KERALA_TRIP.days.find((d) => d.day === playback.dwellingDay) ?? null
      : null;

  const isFinalStopDwell =
    dwellingDayObj !== null &&
    dwellingDayObj.day === DEMO_KERALA_TRIP.days[DEMO_KERALA_TRIP.days.length - 1]?.day;

  const effectiveHeroState: HeroState =
    playback.phase === 'dwell'
      ? isFinalStopDwell
        ? 'celebrating'
        : 'exploring'
      : playback.playing && playback.phase === 'follow'
        ? 'walking'
        : heroState;

  const totalKm = routes.reduce((acc, s) => acc + s.distance_km, 0);
  const totalMin = routes.reduce((acc, s) => acc + s.duration_min, 0);
  const hasApprox = routes.some((s) => s.approximate);

  const handleSelectDay = (day: number) => {
    playback.pause();
    setActiveDay(day);
    setHeroState('walking');
    setTimeout(() => setHeroState('idle'), 900);
  };

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[var(--plum-dark)]">
      <Sidebar />

      <main className="relative flex-1 overflow-hidden">
        {/* Mount only one WebGL engine at a time to prevent browser GL context loss */}
        {!show3D && mapMode === 'maplibre' && (
          <MapView
            trip={DEMO_KERALA_TRIP}
            activeDay={activeDay}
            styleKey={styleKey}
            terrain3D={terrain3D}
            fitSignal={fitSignal}
            playback={playback}
            onUserInteract={playback.pause}
            onSelectDay={handleSelectDay}
            onProjectActive={setHeroPt}
            onRoutesLoaded={setRoutes}
          />
        )}
        {!show3D && mapMode !== 'maplibre' && (
          <CesiumMap
            trip={DEMO_KERALA_TRIP}
            activeDay={activeDay}
            mode={mapMode === 'cinematic3d' ? 'cinematic3d' : 'terrain3d'}
            fitSignal={fitSignal}
            segments={routes}
            playback={playback}
            onUserInteract={playback.pause}
            onSelectDay={handleSelectDay}
          />
        )}

        {/* Synchronized Hero Overlay (follows map.project([lng, lat])) */}
        {!show3D && mapMode === 'maplibre' && (
          <HeroCharacter
            x={heroPt.x}
            y={heroPt.y}
            visible={heroPt.visible}
            state={effectiveHeroState}
            bearingDeg={playback.sample?.bearingDeg}
            label={selectedDayObj ? `Day ${selectedDayObj.day}: ${selectedDayObj.place}` : undefined}
          />
        )}

        {/* Bottom Mini 3D Render Window (PiP) during destination dwell pauses */}
        {!show3D && dwellingDayObj && (() => {
          const slug = dwellingDayObj.place.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          const remainingSec = Math.max(
            0,
            Math.ceil(((1 - playback.phaseProgress) * (DWELL_BASE_MS / 1000)) / playback.speed)
          );
          return (
            <MiniDioramaPip
              stopName={dwellingDayObj.place}
              modelUrl={`/models/${slug}.glb`}
              phaseProgress={playback.phaseProgress}
              remainingSec={remainingSec}
              onExpand={() => {
                playback.pause();
                setActiveDay(dwellingDayObj.day);
                setHeroState('exploring');
                setShow3D(true);
              }}
              onContinue={playback.skipDwell}
            />
          );
        })()}

        {/* Left Floating Day Cards + Route Summary */}
        <div className="absolute left-4 top-4 z-20 flex w-[236px] flex-col gap-2">
          <div className="rounded-2xl bg-[var(--cream)] p-3.5 text-[var(--ink)] shadow-2xl ring-1 ring-black/5">
            <h1 className="text-base font-bold">{DEMO_KERALA_TRIP.destination} Trip</h1>
            <p className="mt-0.5 text-xs font-medium text-[var(--mut)]">
              {totalKm > 0
                ? `${totalKm.toFixed(0)} km · ${(totalMin / 60).toFixed(1)} hrs${
                    hasApprox ? ' (approx)' : ' by road'
                  }`
                : 'Loading road routes…'}
            </p>
          </div>

          {DEMO_KERALA_TRIP.days.map((day) => {
            const isActive = effectiveActiveDay === day.day;
            return (
              <button
                key={day.day}
                type="button"
                onClick={() => handleSelectDay(day.day)}
                style={{ backgroundColor: day.color }}
                className={`flex items-center gap-3 rounded-2xl p-2.5 text-left text-white shadow-lg transition-transform hover:scale-[1.02] ${
                  isActive ? 'ring-2 ring-white' : 'opacity-92'
                }`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/25 text-xs font-bold">
                  {day.day}
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] opacity-85">Day {day.day}</div>
                  <div className="truncate text-sm font-bold">{day.place}</div>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setHeroState('exploring');
              setShow3D(true);
            }}
            className="mt-1 rounded-2xl bg-[var(--plum)] py-2.5 text-xs font-bold text-white shadow-xl transition-transform hover:scale-[1.02]"
          >
            🧊 Open 3D Scene ({selectedDayObj?.place ?? DEMO_KERALA_TRIP.destination})
          </button>
        </div>

        {/* Bottom Floating Map Mode, Style & 3D Controls Bar (single-row, scrollable, clear of Day panel & attribution) */}
        <div className="absolute bottom-4 left-4 right-4 z-20 flex items-center gap-1 overflow-x-auto whitespace-nowrap rounded-2xl bg-[#26101c]/95 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-2xl ring-1 ring-white/15 backdrop-blur-md md:bottom-8 md:left-1/2 md:right-auto md:max-w-[calc(100%-396px)] md:-translate-x-1/2">
          <MapModeSwitcher mode={mapMode} onChange={handleMapModeChange} />
          {mapMode === 'maplibre' && (
            <>
              <div className="mx-1 h-4 w-px bg-white/25" />
              {MAP_STYLES.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStyleKey(opt.key)}
                  className={`flex items-center gap-1 rounded-full px-3 py-1.5 transition-colors ${
                    styleKey === opt.key ? 'bg-[var(--cream)] text-[var(--ink)]' : 'hover:bg-white/15'
                  }`}
                >
                  <span>{opt.emoji}</span>
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              ))}
              <div className="mx-1 h-4 w-px bg-white/25" />
              <button
                type="button"
                onClick={() => setTerrain3D((t) => !t)}
                className={`rounded-full px-3 py-1.5 transition-colors ${
                  terrain3D ? 'bg-violet-500 text-white' : 'hover:bg-white/15'
                }`}
              >
                🏔️ Hillshade
              </button>
            </>
          )}
          <RoutePlaybackControls playback={playback} />
          <button
            type="button"
            onClick={() => {
              playback.pause();
              setFitSignal((s) => s + 1);
            }}
            className="rounded-full px-3 py-1.5 hover:bg-white/15"
          >
            Fit
          </button>
        </div>

        {/* Right Day Details Panel */}
        {selectedDayObj && (
          <div className="pointer-events-none absolute bottom-16 left-3 right-3 top-auto z-30 h-[48vh] md:bottom-4 md:left-auto md:right-4 md:top-4 md:h-auto">
            <div className="pointer-events-auto h-full">
              <DayDetailsPanel
                day={{
                  day_number: selectedDayObj.day,
                  place_name: selectedDayObj.place,
                  description: selectedDayObj.description,
                  emoji: selectedDayObj.emoji,
                  colors: [selectedDayObj.color, '#3b1d2e'],
                }}
                destination={DEMO_KERALA_TRIP.destination}
                onClose={() => setActiveDay(null)}
                onOpen3D={() => {
                  playback.pause();
                  setHeroState('exploring');
                  setShow3D(true);
                }}
              />
            </div>
          </div>
        )}

        {/* Per-Destination 3D Diorama (.glb when available, illustrative Three.js fallback otherwise) */}
        {show3D && (() => {
          const stopName = selectedDayObj?.place ?? DEMO_KERALA_TRIP.destination;
          const slug = stopName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          return (
            <DestinationScene
              scene={{
                destination_id: slug,
                title: `${stopName} 3D Diorama`,
                is_illustrative: true,
                subtitle: selectedDayObj?.description ?? 'Terrain-constrained coastal 3D view',
                model_url: `/models/${slug}.glb`,
              }}
              onClose={() => {
                setShow3D(false);
                setHeroState('idle');
              }}
            />
          );
        })()}
      </main>
    </div>
  );
}
