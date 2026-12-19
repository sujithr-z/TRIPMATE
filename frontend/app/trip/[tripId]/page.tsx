'use client';

import { useEffect, useState } from 'react';
import { Sidebar } from '@/components/cinematic/Sidebar';
import { DayDetailsPanel } from '@/components/cinematic/DayDetailsPanel';
import { MapView, type ProjectedPoint } from '@/map/MapView';
import { MAP_STYLES, type MapStyleKey } from '@/map/mapStyles';
import { HeroCharacter } from '@/three/HeroCharacter';
import { type HeroState } from '@/three/HeroAnimation';
import { DestinationScene } from '@/three/DestinationScene';
import type { RouteSegment, TripMapData } from '@/geography/coordinates';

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
  const [styleKey, setStyleKey] = useState<MapStyleKey>('liberty');
  const [terrain3D, setTerrain3D] = useState(true);
  const [fitSignal, setFitSignal] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [show3D, setShow3D] = useState(false);

  const selectedDayObj =
    activeDay !== null ? DEMO_KERALA_TRIP.days.find((d) => d.day === activeDay) ?? null : null;

  const totalKm = routes.reduce((acc, s) => acc + s.distance_km, 0);
  const totalMin = routes.reduce((acc, s) => acc + s.duration_min, 0);
  const hasApprox = routes.some((s) => s.approximate);

  const handleSelectDay = (day: number) => {
    setPlaying(false);
    setActiveDay(day);
    setHeroState('walking');
    setTimeout(() => setHeroState('idle'), 900);
  };

  // Route playback: fly smoothly from Day 1 -> Day 2 -> Day 3
  useEffect(() => {
    if (!playing) return;
    let idx = 0;
    setActiveDay(DEMO_KERALA_TRIP.days[0].day);
    setHeroState('walking');
    const id = setInterval(() => {
      idx += 1;
      if (idx >= DEMO_KERALA_TRIP.days.length) {
        setPlaying(false);
        setHeroState('celebrating');
        setTimeout(() => setHeroState('idle'), 1400);
        return;
      }
      setActiveDay(DEMO_KERALA_TRIP.days[idx].day);
    }, 2400);
    return () => clearInterval(id);
  }, [playing]);

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[var(--plum-dark)]">
      <Sidebar />

      <main className="relative flex-1 overflow-hidden">
        <MapView
          trip={DEMO_KERALA_TRIP}
          activeDay={activeDay}
          styleKey={styleKey}
          terrain3D={terrain3D}
          fitSignal={fitSignal}
          onSelectDay={handleSelectDay}
          onProjectActive={setHeroPt}
          onRoutesLoaded={setRoutes}
        />

        {/* Synchronized Hero Overlay (follows map.project([lng, lat])) */}
        <HeroCharacter
          x={heroPt.x}
          y={heroPt.y}
          visible={heroPt.visible}
          state={heroState}
          label={selectedDayObj ? `Day ${selectedDayObj.day}: ${selectedDayObj.place}` : undefined}
        />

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
            const isActive = activeDay === day.day;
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
            🧊 Open 3D Scene (Varkala)
          </button>
        </div>

        {/* Bottom Floating Map Style & 3D Controls Bar */}
        <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full bg-[var(--plum)]/90 p-1.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md">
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
            🏔️ 3D
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="rounded-full px-3 py-1.5 hover:bg-white/15"
          >
            {playing ? '⏸ Stop' : '▶ Play'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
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
              />
            </div>
          </div>
        )}

        {/* Illustrative Three.js Destination Scene */}
        {show3D && (
          <DestinationScene
            scene={{
              destination_id: 'varkala',
              title: 'Varkala Cliff & Beach',
              is_illustrative: true,
              subtitle: 'Stylized coastal viewpoint with laterite cliffs & Arabian Sea',
            }}
            onClose={() => {
              setShow3D(false);
              setHeroState('idle');
            }}
          />
        )}
      </main>
    </div>
  );
}
