'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import dynamic from 'next/dynamic';
import { Sidebar } from '@/components/cinematic/Sidebar';
import { PlanningSequence } from '@/components/cinematic/PlanningSequence';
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
import { planToTripMapData } from '@/geography/fromPlan';
import type { RouteSegment } from '@/geography/coordinates';
import { buildResampledRoute } from '@/geography/routeAnimation';
import { DWELL_BASE_MS, useRoutePlayback } from '@/hooks/useRoutePlayback';
import { sendChatMessage } from '@/services/api';
import {
  createInitialPlannerState,
  selectPlan,
  type PlannerState,
} from '@/services/plannerState';

type Stage = 'home' | 'planning' | 'overview';

export default function PlannerPage() {
  const [stage, setStage] = useState<Stage>('home');
  const [planningDone, setPlanningDone] = useState(false);
  const [state, setState] = useState<PlannerState>(() => createInitialPlannerState());
  const [input, setInput] = useState('');
  const [bubble, setBubble] = useState('Where shall we go today? ✨');
  const [selectedDayNum, setSelectedDayNum] = useState<number | null>(1);
  const [heroPt, setHeroPt] = useState<ProjectedPoint>({ x: 0, y: 0, visible: false });
  const [heroState, setHeroState] = useState<HeroState>('idle');
  const [routes, setRoutes] = useState<RouteSegment[]>([]);
  const [styleKey, setStyleKey] = useState<MapStyleKey>('mt-hybrid');
  const [terrain3D, setTerrain3D] = useState(true);
  const [fitSignal, setFitSignal] = useState(0);
  const [show3D, setShow3D] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);
  const [mapMode, setMapMode] = useState<MapEngineMode>('maplibre');

  const handleMapModeChange = useCallback((next: MapEngineMode) => {
    setMapMode(next);
  }, []);

  const activePlan =
    state.plans && state.selectedPlanIndex !== null
      ? state.plans[state.selectedPlanIndex]
      : state.plans?.[0] ?? null;

  const tripMapData = useMemo(() => {
    if (!activePlan) return null;
    return planToTripMapData(
      state.tripRequest.destination ?? 'Trip',
      activePlan,
      activePlan.id
    );
  }, [activePlan, state.tripRequest.destination]);

  const resampledRoute = useMemo(
    () => (tripMapData ? buildResampledRoute(routes, tripMapData.days) : null),
    [routes, tripMapData]
  );
  const playback = useRoutePlayback(resampledRoute);

  const effectiveSelectedDay =
    playback.playing || playback.phase === 'dwell' ? playback.activeDay : selectedDayNum;
  const activeDayCard =
    activePlan && effectiveSelectedDay !== null
      ? activePlan.days.find((d) => d.day_number === effectiveSelectedDay) ?? null
      : null;

  const dwellingDayCard =
    activePlan && playback.phase === 'dwell' && playback.dwellingDay !== null
      ? activePlan.days.find((d) => d.day_number === playback.dwellingDay) ?? null
      : null;

  const isFinalStopDwell =
    dwellingDayCard !== null &&
    activePlan !== null &&
    dwellingDayCard.day_number === activePlan.days[activePlan.days.length - 1]?.day_number;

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

  const handlePlanningComplete = useCallback(() => {
    setPlanningDone(true);
  }, []);

  useEffect(() => {
    if (stage === 'planning' && planningDone && state.plans) {
      setStage('overview');
      setSelectedDayNum(state.plans[0]?.days[0]?.day_number ?? 1);
      setHeroState('celebrating');
      setTimeout(() => setHeroState('idle'), 1400);
    }
  }, [stage, planningDone, state.plans]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const msg = input.trim();
    if (!msg || state.isLoading) return;
    setInput('');
    await startTrip(msg);
  };

  const startTrip = async (message: string) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null, lastMessage: message }));
    setPlanningDone(false);
    setBubble('Thinking up an awesome trip for you…');
    setStage('planning');

    try {
      const response = await sendChatMessage(message, state.tripRequest);

      if (response.status === 'ready' && response.plans) {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: null,
          tripRequest: response.trip_request,
          plans: response.plans,
          selectedPlanIndex: 0,
        }));
        return;
      }

      if (response.status === 'needs_info') {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: null,
          tripRequest: response.trip_request,
        }));
        setBubble(
          response.follow_up_question ?? 'When are you travelling and what is your budget?'
        );
        setStage('home');
        return;
      }

      throw new Error(response.message ?? 'AI service returned an unexpected response.');
    } catch (err) {
      // Never mask real API errors with silent demo fallback data.
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not reach TripMate AI. Please check your connection and try again.';
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: msg,
        plans: null,
      }));
      setBubble(
        'Oops, my travel compass got stuck! Please retry once the AI service is available.'
      );
      setStage('home');
    }
  };

  const handleSelectDay = (day: number) => {
    playback.pause();
    setSelectedDayNum(day);
    setHeroState('walking');
    setTimeout(() => setHeroState('idle'), 900);
  };

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[var(--plum-dark)]">
      <Sidebar />

      <main className="relative flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {/* STAGE 1: HOME / GLOBE + AI CHAT */}
          {stage === 'home' && (
            <motion.section
              key="home"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.45 }}
              className="relative flex h-full w-full flex-col justify-between overflow-hidden"
            >
              <img
                src="/images/globe-hero.jpg"
                alt="Cinematic Earth globe"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#1e101c]/55 via-transparent to-[#1e101c]/80" />

              <header className="relative z-10 flex items-center justify-between px-5 pt-5 md:px-8">
                <div className="flex items-center gap-3 rounded-full bg-[var(--cream)] px-3.5 py-1.5 text-[var(--ink)] shadow-lg backdrop-blur-md">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--plum)] text-xs text-white">
                    ✈️
                  </span>
                  <span className="text-sm font-semibold">TripMate AI</span>
                </div>
              </header>

              <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4">
                <motion.div
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.15, type: 'spring', stiffness: 180, damping: 18 }}
                  className="mb-3 max-w-sm rounded-2xl rounded-bl-sm bg-[var(--cream)] px-5 py-3 text-center text-base font-medium text-[var(--ink)] shadow-2xl"
                >
                  <p>{bubble}</p>
                  {state.error && (
                    <div className="mt-2.5 flex flex-col items-center gap-2 border-t border-[var(--cream-muted)] pt-2">
                      <span className="text-xs text-red-700">{state.error}</span>
                      {state.lastMessage && (
                        <button
                          type="button"
                          onClick={() => void startTrip(state.lastMessage!)}
                          disabled={state.isLoading}
                          className="rounded-full bg-[var(--plum)] px-4 py-1.5 text-xs font-semibold text-white shadow disabled:opacity-50"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  )}
                </motion.div>

                <motion.img
                  src="/images/bear-mascot.jpg"
                  alt="TripMate explorer bear mascot"
                  className="mascot-float h-40 w-40 rounded-[36px] border-4 border-[var(--cream)]/90 object-cover shadow-[0_24px_50px_-10px_rgba(0,0,0,0.65)] md:h-48 md:w-48"
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 16 }}
                />

                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {[
                    'plan a trip for 3 days in Kerala',
                    '4 days in Goa with friends',
                    'Weekend getaway to Munnar',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void startTrip(prompt)}
                      className="rounded-full bg-[var(--cream)] px-4 py-1.5 text-xs font-semibold text-[var(--ink)] shadow-md ring-1 ring-black/10 transition-transform hover:scale-105 hover:bg-white"
                    >
                      ✨ {prompt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative z-10 mx-auto w-full max-w-2xl px-4 pb-6 md:pb-8">
                <form
                  onSubmit={handleSubmit}
                  className="flex items-center gap-2 rounded-full bg-[var(--cream)] p-2 pl-5 shadow-2xl"
                >
                  <input
                    id="trip-prompt"
                    name="prompt"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="plan a trip for 3 days in Kerala"
                    aria-label="Trip request"
                    disabled={state.isLoading}
                    className="min-w-0 flex-1 bg-transparent text-sm text-[var(--ink)] outline-none placeholder:text-[var(--mut)] md:text-base"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || state.isLoading}
                    aria-label="Send"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--plum)] text-base text-white shadow transition-transform hover:scale-105 disabled:opacity-40"
                  >
                    ➤
                  </button>
                </form>
              </div>
            </motion.section>
          )}

          {/* STAGE 2: 4-STEP ANIMATED ROUTE MAPPING */}
          {stage === 'planning' && (
            <motion.section
              key="planning"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full w-full"
            >
              <PlanningSequence
                destination={state.tripRequest.destination ?? 'Trip'}
                onComplete={handlePlanningComplete}
              />
            </motion.section>
          )}

          {/* STAGE 3: CANONICAL MAPLIBRE OVERVIEW & DAY DETAILS */}
          {stage === 'overview' && activePlan && tripMapData && (
            <motion.section
              key="overview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative h-full w-full overflow-hidden"
            >
              {tripMapData.days.length > 0 ? (
                <>
                  {/* Mount only one WebGL engine at a time to prevent browser GL context loss */}
                  {!show3D && mapMode === 'maplibre' && (
                    <MapView
                      trip={tripMapData}
                      activeDay={selectedDayNum}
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
                      trip={tripMapData}
                      activeDay={selectedDayNum}
                      mode={mapMode === 'cinematic3d' ? 'cinematic3d' : 'terrain3d'}
                      fitSignal={fitSignal}
                      segments={routes}
                      playback={playback}
                      onUserInteract={playback.pause}
                      onSelectDay={handleSelectDay}
                    />
                  )}
                  {!show3D && mapMode === 'maplibre' && (
                    <HeroCharacter
                      x={heroPt.x}
                      y={heroPt.y}
                      visible={heroPt.visible}
                      state={effectiveHeroState}
                      bearingDeg={playback.sample?.bearingDeg}
                      label={
                        activeDayCard
                          ? `Day ${activeDayCard.day_number}: ${activeDayCard.place_name}`
                          : undefined
                      }
                    />
                  )}
                  {!show3D && dwellingDayCard && (() => {
                    const slug = dwellingDayCard.place_name
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-');
                    const remainingSec = Math.max(
                      0,
                      Math.ceil(
                        ((1 - playback.phaseProgress) * (DWELL_BASE_MS / 1000)) / playback.speed
                      )
                    );
                    return (
                      <MiniDioramaPip
                        stopName={dwellingDayCard.place_name}
                        modelUrl={`/models/${slug}.glb`}
                        phaseProgress={playback.phaseProgress}
                        remainingSec={remainingSec}
                        onExpand={() => {
                          playback.pause();
                          setSelectedDayNum(dwellingDayCard.day_number);
                          setHeroState('exploring');
                          setShow3D(true);
                        }}
                        onContinue={playback.skipDwell}
                      />
                    );
                  })()}
                </>
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[var(--plum-dark)] p-6 text-center text-white">
                  <div className="max-w-md rounded-3xl bg-[var(--cream)] p-6 text-[var(--ink)] shadow-2xl">
                    <h2 className="text-lg font-bold">Itinerary ready (coordinates missing)</h2>
                    <p className="mt-2 text-sm text-[var(--mut)]">
                      The AI returned day plans without valid map coordinates. You can still browse
                      all day details on the side.
                    </p>
                  </div>
                </div>
              )}

              {/* Left Floating Plan Selector & Day Cards */}
              <div className="absolute left-4 top-4 z-20 flex w-[236px] flex-col gap-2">
                <div className="rounded-2xl bg-[var(--cream)] p-3.5 text-[var(--ink)] shadow-2xl">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">{tripMapData.destination}</h2>
                    <button
                      type="button"
                      onClick={() => setStage('home')}
                      className="text-xs font-semibold text-[var(--day-1)] hover:underline"
                    >
                      New
                    </button>
                  </div>
                  {totalKm > 0 && (
                    <p className="mt-0.5 text-[11px] text-[var(--mut)]">
                      {totalKm.toFixed(0)} km · {(totalMin / 60).toFixed(1)} hrs
                      {hasApprox ? ' (approx)' : ' by road'}
                    </p>
                  )}
                  <div className="mt-2 flex gap-1">
                    {state.plans?.map((p, i) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setState((prev) => selectPlan(prev, i));
                          setSelectedDayNum(p.days[0]?.day_number ?? 1);
                        }}
                        className={`flex-1 rounded-lg py-1 text-[11px] font-semibold transition-colors ${
                          (state.selectedPlanIndex ?? 0) === i
                            ? 'bg-[var(--plum)] text-white'
                            : 'bg-[var(--cream-muted)] text-[var(--ink)]'
                        }`}
                      >
                        P{i + 1}
                      </button>
                    ))}
                  </div>
                </div>

                {activePlan.days.map((day) => {
                  const active = effectiveSelectedDay === day.day_number;
                  return (
                    <button
                      key={day.day_number}
                      type="button"
                      onClick={() => handleSelectDay(day.day_number)}
                      style={{ backgroundColor: day.colors[0] }}
                      className={`flex items-center gap-3 rounded-2xl p-2.5 text-left text-white shadow-lg transition-transform hover:scale-[1.02] ${
                        active ? 'ring-2 ring-white' : 'opacity-92'
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/25 text-xs font-bold">
                        {day.day_number}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[10px] opacity-85">Day {day.day_number}</div>
                        <div className="truncate text-sm font-bold">{day.place_name}</div>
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
                  className="mt-1 rounded-2xl bg-[var(--plum)] py-2.5 text-xs font-bold text-white shadow-xl"
                >
                  🧊 Open 3D Scene ({activeDayCard?.place_name ?? tripMapData.destination})
                </button>
              </div>

              {/* Bottom Style & 3D Mode Switcher Bar (kept clear of bottom-left Cesium attribution) */}
              {tripMapData.days.length > 0 && (
                <div className="absolute bottom-10 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[var(--plum)]/90 p-1.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md">
                  <MapModeSwitcher mode={mapMode} onChange={handleMapModeChange} />
                  {mapMode === 'maplibre' && (
                    <>
                      <div className="mx-0.5 h-4 w-px bg-white/25" />
                      {MAP_STYLES.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setStyleKey(opt.key)}
                          className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 transition-colors ${
                            styleKey === opt.key
                              ? 'bg-[var(--cream)] text-[var(--ink)]'
                              : 'hover:bg-white/15'
                          }`}
                        >
                          <span>{opt.emoji}</span>
                          <span className="hidden lg:inline">{opt.label}</span>
                        </button>
                      ))}
                      <div className="mx-0.5 h-4 w-px bg-white/25" />
                      <button
                        type="button"
                        onClick={() => setTerrain3D((t) => !t)}
                        className={`rounded-full px-2.5 py-1.5 ${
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
                    className="rounded-full px-2.5 py-1.5 hover:bg-white/15"
                  >
                    Fit
                  </button>
                </div>
              )}

              {/* Right Day Details Panel (mobile bottom sheet / desktop side panel) */}
              {activeDayCard && (
                <div className="pointer-events-none absolute inset-x-3 bottom-16 top-auto z-30 h-[48vh] md:inset-x-auto md:bottom-4 md:right-4 md:top-4 md:z-20 md:h-auto">
                  <div className="pointer-events-auto h-full">
                    <DayDetailsPanel
                      day={activeDayCard}
                      destination={tripMapData.destination}
                      onClose={() => setSelectedDayNum(null)}
                    />
                  </div>
                </div>
              )}

              {/* Bottom-Left Mini Chat */}
              {chatOpen && (
                <div className="absolute bottom-4 left-4 z-20 hidden w-[260px] rounded-3xl bg-[var(--cream)]/95 p-3 text-[var(--ink)] shadow-2xl md:block">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold">TripMate AI</span>
                    <button
                      type="button"
                      onClick={() => setChatOpen(false)}
                      className="text-xs text-[var(--mut)]"
                    >
                      ✕
                    </button>
                  </div>
                  <form
                    onSubmit={handleSubmit}
                    className="flex items-center gap-1.5 rounded-full bg-white p-1 pl-3 shadow-inner"
                  >
                    <input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Ask for a new trip…"
                      className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                    />
                    <button
                      type="submit"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--plum)] text-xs text-white"
                    >
                      ➤
                    </button>
                  </form>
                </div>
              )}

              {show3D && (() => {
                const stopName = activeDayCard?.place_name ?? tripMapData.destination;
                const slug = stopName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                return (
                  <DestinationScene
                    scene={{
                      destination_id: slug,
                      title: `${stopName} 3D Diorama`,
                      is_illustrative: true,
                      subtitle:
                        activeDayCard?.description ??
                        'Terrain-constrained 3D diorama with drag-orbit and zoom controls',
                      model_url: `/models/${slug}.glb`,
                    }}
                    onClose={() => {
                      setShow3D(false);
                      setHeroState('idle');
                    }}
                  />
                );
              })()}
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
