'use client';

import type { ItineraryPlan } from '@/types/planner';
import { HeroMascot } from '@/components/HeroMascot';

interface ItineraryViewProps {
  title: string;
  plans: ItineraryPlan[];
  selectedIndex: number | null;
  onSelectPlan: (index: number) => void;
  onBackToPlans: () => void;
  onStartOver: () => void;
}

export function ItineraryView({
  title,
  plans,
  selectedIndex,
  onSelectPlan,
  onBackToPlans,
  onStartOver,
}: ItineraryViewProps) {
  const activePlan = selectedIndex !== null ? plans[selectedIndex] : null;

  return (
    <div className="relative flex h-full w-full flex-col justify-between bg-[#dff1e4] dark:bg-[#0e2a20]">
      <div className="flex items-center justify-between px-4 pt-4">
        <button
          type="button"
          onClick={activePlan ? onBackToPlans : onStartOver}
          className="rounded-full bg-[var(--card)] px-3.5 py-1.5 text-sm font-medium shadow"
        >
          {activePlan ? '‹ Plans' : '‹ Home'}
        </button>
        <h2 className="text-base font-semibold">
          {activePlan ? activePlan.title : title}
        </h2>
        <div className="w-16" />
      </div>

      {!activePlan ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-5">
          <div className="flex items-center gap-3">
            <HeroMascot emotion="love" size={92} />
            <div className="max-w-[180px] rounded-2xl rounded-bl-sm border-2 border-[var(--leaf)] bg-[var(--card)] px-3 py-2 text-sm shadow-sm">
              Here are 3 plans I worked out for you!
            </div>
          </div>
          <div className="grid w-full grid-cols-1 gap-3 pt-4">
            {plans.map((plan, idx) => (
              <button
                key={plan.id}
                type="button"
                onClick={() => onSelectPlan(idx)}
                className="rounded-2xl border-2 border-[var(--leaf)] bg-[var(--card)] px-4 py-3 text-left shadow transition-transform hover:scale-[1.01]"
              >
                <div className="text-base font-semibold">
                  Plan {idx + 1}: {plan.title}
                </div>
                <div className="text-xs text-[var(--mut)]">{plan.summary}</div>
                <div className="mt-1 text-xs font-medium text-[var(--leaf)]">
                  {plan.days.length} days
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="relative flex-1 overflow-y-auto px-4 pb-6 pt-4">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
          >
            <path className="route-path" d="M50 8 Q20 30 50 50 T50 92" />
          </svg>
          <div className="relative flex flex-col gap-3">
            {activePlan.days.map((day) => (
              <div
                key={day.day_number}
                className="flex items-center gap-3 rounded-2xl border-2 border-white bg-[var(--card)] p-3 shadow-md"
              >
                <div
                  className="flex h-16 w-20 shrink-0 items-center justify-center rounded-xl text-3xl shadow-inner"
                  style={{
                    background: `linear-gradient(135deg, ${day.colors[0]}, ${day.colors[1]})`,
                  }}
                >
                  {day.emoji}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="inline-block rounded-full bg-[var(--ink)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--pale)]">
                    Day {day.day_number}
                  </span>
                  <div className="mt-1 text-sm font-semibold">{day.place_name}</div>
                  <p className="text-xs text-[var(--mut)]">{day.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
