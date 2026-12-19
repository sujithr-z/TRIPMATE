'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from '@/components/cinematic/Sidebar';
import { PlanningSequence } from '@/components/cinematic/PlanningSequence';
import { DayDetailsPanel } from '@/components/cinematic/DayDetailsPanel';
import { sendChatMessage } from '@/services/api';
import { FALLBACK_KERALA_PLANS } from '@/services/fallbackPlans';
import {
  createInitialPlannerState,
  selectPlan,
  type PlannerState,
} from '@/services/plannerState';

type Stage = 'home' | 'planning' | 'overview';

const PIN_POSITIONS = [
  { x: 30, y: 24, color: 'var(--day-1)' },
  { x: 46, y: 54, color: 'var(--day-2)' },
  { x: 64, y: 78, color: 'var(--day-3)' },
  { x: 76, y: 38, color: '#d97706' },
];

export default function PlannerPage() {
  const [stage, setStage] = useState<Stage>('home');
  const [state, setState] = useState<PlannerState>(() => createInitialPlannerState());
  const [input, setInput] = useState('');
  const [bubble, setBubble] = useState('Where shall we go today? ✨');
  const [selectedDayIdx, setSelectedDayIdx] = useState<number | null>(0);
  const [chatOpen, setChatOpen] = useState(true);
  const [planningDone, setPlanningDone] = useState(false);

  const activePlan =
    state.plans && state.selectedPlanIndex !== null
      ? state.plans[state.selectedPlanIndex]
      : state.plans?.[0] ?? null;

  const activeDay =
    activePlan && selectedDayIdx !== null ? activePlan.days[selectedDayIdx] ?? null : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const msg = input.trim();
    if (!msg || state.isLoading) return;
    setInput('');
    await startTrip(msg);
  };

  const startTrip = async (message: string) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null, lastMessage: message }));
    setBubble('Thinking up an awesome trip for you…');
    setPlanningDone(false);
    setStage('planning');

    try {
      const response = await sendChatMessage(message, {
        ...state.tripRequest,
        destination: state.tripRequest.destination ?? (message.includes('Kerala') ? 'Kerala' : message),
        duration_days: state.tripRequest.duration_days ?? 3,
      });

      if (response.status === 'ready' && response.plans) {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          tripRequest: response.trip_request,
          plans: response.plans,
          selectedPlanIndex: 0,
        }));
        return;
      }

      // If missing info or backend needs more details, show follow-up in chat on home
      if (response.status === 'needs_info') {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          tripRequest: response.trip_request,
        }));
        setBubble(response.follow_up_question ?? 'When are you travelling and what is your budget?');
        setStage('home');
        return;
      }

      throw new Error(response.message ?? 'AI unavailable');
    } catch {
      // Smooth demo fallback so the interactive UI always shines when AI credits are pending
      setState((prev) => ({
        ...prev,
        isLoading: false,
        tripRequest: {
          ...prev.tripRequest,
          destination: prev.tripRequest.destination ?? 'Kerala',
          duration_days: 3,
        },
        plans: FALLBACK_KERALA_PLANS,
        selectedPlanIndex: 0,
      }));
      setBubble('Previewing our curated Kerala itinerary while live AI credits are pending.');
    }
  };

  const handlePlanningComplete = useCallback(() => {
    setPlanningDone(true);
  }, []);

  useEffect(() => {
    if (stage === 'planning' && planningDone && state.plans) {
      setStage('overview');
      setSelectedDayIdx(0);
    }
  }, [stage, planningDone, state.plans]);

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
              {/* Full-bleed cinematic globe backdrop */}
              <img
                src="/images/globe-hero.jpg"
                alt="Cinematic Earth globe"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#1e101c]/55 via-transparent to-[#1e101c]/80" />

              {/* Top Header */}
              <header className="relative z-10 flex items-center justify-between px-5 pt-5 md:px-8">
                <div className="flex items-center gap-3 rounded-full bg-[var(--cream)]/90 px-3.5 py-1.5 text-[var(--ink)] shadow-lg backdrop-blur-md">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--plum)] text-xs text-white">
                    ✈️
                  </span>
                  <span className="text-sm font-semibold">TripMate AI</span>
                </div>
                <div className="rounded-full bg-[var(--cream)]/90 px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] shadow-lg backdrop-blur-md">
                  27°C · Partly Cloudy
                </div>
              </header>

              {/* Center Mascot + Speech Bubble */}
              <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4">
                <motion.div
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.15, type: 'spring', stiffness: 180, damping: 18 }}
                  className="mb-3 max-w-xs rounded-2xl rounded-bl-sm bg-[var(--cream)] px-5 py-3 text-center text-base font-medium text-[var(--ink)] shadow-2xl"
                >
                  {bubble}
                </motion.div>

                <motion.img
                  src="/images/bear-mascot.jpg"
                  alt="TripMate explorer bear mascot"
                  className="mascot-float h-40 w-40 rounded-[36px] border-4 border-[var(--cream)]/90 object-cover shadow-[0_24px_50px_-10px_rgba(0,0,0,0.65)] md:h-48 md:w-48"
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 16 }}
                />

                {/* Quick prompt chips */}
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
                      className="rounded-full bg-[var(--cream)]/90 px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] shadow transition-transform hover:scale-105 hover:bg-white"
                    >
                      ✨ {prompt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Floating Bottom Chat Input Bar */}
              <div className="relative z-10 mx-auto w-full max-w-2xl px-4 pb-6 md:pb-8">
                <form
                  onSubmit={handleSubmit}
                  className="flex items-center gap-2 rounded-full bg-[var(--cream)] p-2 pl-5 shadow-2xl"
                >
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="plan a trip for 3 days in Kerala"
                    aria-label="Trip request"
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
                destination={state.tripRequest.destination ?? 'Kerala'}
                onComplete={handlePlanningComplete}
              />
            </motion.section>
          )}

          {/* STAGE 3: INTERACTIVE MAP OVERVIEW & DAY DETAILS */}
          {stage === 'overview' && activePlan && (
            <motion.section
              key="overview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative h-full w-full overflow-hidden"
            >
              {/* Aerial Map Backdrop */}
              <img
                src="/images/kerala-map.jpg"
                alt="Interactive Kerala route map"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#1e101c]/55 via-transparent to-[#1e101c]/45" />

              {/* Animated Glowing Route Path */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <path d="M 30 24 Q 44 40 46 54 T 64 78" className="glow-route-bg" />
                <path d="M 30 24 Q 44 40 46 54 T 64 78" className="glow-route" />
              </svg>

              {/* Floating Map Pins */}
              {activePlan.days.map((day, idx) => {
                const pos = PIN_POSITIONS[idx % PIN_POSITIONS.length];
                const isSelected = selectedDayIdx === idx;
                return (
                  <motion.button
                    key={day.day_number}
                    type="button"
                    onClick={() => setSelectedDayIdx(idx)}
                    style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: isSelected ? 1.12 : 1, opacity: 1 }}
                    transition={{ delay: idx * 0.12, type: 'spring', stiffness: 260 }}
                    className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border-2 border-white px-3 py-1.5 text-xs font-bold text-white shadow-xl"
                  >
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[11px]"
                      style={{ backgroundColor: pos.color }}
                    >
                      {day.day_number}
                    </span>
                    <span className="rounded-md bg-[var(--plum)]/90 px-2 py-0.5 backdrop-blur-sm">
                      {day.place_name}
                    </span>
                  </motion.button>
                );
              })}

              {/* Top-Left Plan Selector & Day Pills */}
              <div className="absolute left-4 top-4 z-20 flex w-[230px] flex-col gap-2.5 md:left-6 md:top-6">
                <div className="rounded-2xl bg-[var(--cream)]/95 p-3 text-[var(--ink)] shadow-xl backdrop-blur-md">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">
                      {state.tripRequest.destination ?? 'Kerala'} Getaway
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStage('home')}
                      className="text-xs font-semibold text-[var(--day-1)] hover:underline"
                    >
                      New
                    </button>
                  </div>
                  <div className="mt-1 flex gap-1">
                    {state.plans?.map((p, i) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setState((prev) => selectPlan(prev, i));
                          setSelectedDayIdx(0);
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

                {/* Color-coded Day Cards */}
                <div className="flex flex-col gap-2">
                  {activePlan.days.map((day, idx) => {
                    const pos = PIN_POSITIONS[idx % PIN_POSITIONS.length];
                    const active = selectedDayIdx === idx;
                    return (
                      <button
                        key={day.day_number}
                        type="button"
                        onClick={() => setSelectedDayIdx(idx)}
                        className={`flex items-center gap-3 rounded-2xl p-2.5 text-left text-white shadow-lg backdrop-blur-md transition-transform hover:scale-[1.02] ${
                          active ? 'ring-2 ring-white' : 'opacity-90'
                        }`}
                        style={{ backgroundColor: pos.color }}
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/25 text-sm font-bold">
                          {day.day_number}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[11px] opacity-85">Day {day.day_number}</div>
                          <div className="truncate text-sm font-bold">{day.place_name}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Slide-in Day Details Panel (desktop) / Modal sheet (mobile) */}
              <div className="pointer-events-none absolute inset-x-3 bottom-3 top-20 z-30 md:pointer-events-auto md:inset-x-auto md:bottom-4 md:right-4 md:top-4 md:z-20">
                <AnimatePresence mode="wait">
                  {activeDay && (
                    <div className="pointer-events-auto h-full w-full">
                      <DayDetailsPanel
                        key={activeDay.day_number}
                        day={activeDay}
                        destination={state.tripRequest.destination ?? 'Kerala'}
                        onClose={() => setSelectedDayIdx(null)}
                      />
                    </div>
                  )}
                </AnimatePresence>
              </div>

              {/* Bottom-Left Floating Mini AI Chat */}
              {chatOpen && (
                <div className="absolute bottom-4 left-4 z-20 w-[290px] rounded-3xl bg-[var(--cream)]/95 p-3 text-[var(--ink)] shadow-2xl backdrop-blur-md md:bottom-6 md:left-6">
                  <div className="mb-2 flex items-center gap-2.5">
                    <img
                      src="/images/bear-mascot.jpg"
                      alt="Hero"
                      className="h-9 w-9 rounded-full object-cover shadow"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold">TripMate AI</div>
                      <div className="text-[11px] text-[var(--day-3)]">● Online</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setChatOpen(false)}
                      className="text-xs text-[var(--mut)] hover:text-[var(--ink)]"
                    >
                      ✕
                    </button>
                  </div>
                  <p className="mb-2.5 text-xs text-[var(--mut)]">
                    Click any day pill or pin to explore places, timeline, stays &amp; tips!
                  </p>
                  <form onSubmit={handleSubmit} className="flex items-center gap-1.5 rounded-full bg-white p-1 pl-3 shadow-inner">
                    <input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Ask anything…"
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
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
