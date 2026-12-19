'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

interface PlanningSequenceProps {
  destination: string;
  onComplete: () => void;
}

const STEPS = [
  { label: 'Finding the best places…', sub: 'Scanning top spots & local gems' },
  { label: 'Mapping the route…', sub: 'Optimizing your day-by-day path' },
  { label: 'Almost there…', sub: 'Adding sunset views & cozy stays' },
  { label: 'Your trip is ready!', sub: 'Let’s explore your itinerary ✨' },
];

export function PlanningSequence({ destination, onComplete }: PlanningSequenceProps) {
  const [step, setStep] = useState(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const timers = [
      setTimeout(() => setStep(1), 900),
      setTimeout(() => setStep(2), 1800),
      setTimeout(() => setStep(3), 2700),
      setTimeout(() => onCompleteRef.current(), 3500),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[var(--plum-dark)]">
      {/* Aerial Map Backdrop */}
      <img
        src="/images/kerala-map.jpg"
        alt="Trip route map"
        className="absolute inset-0 h-full w-full object-cover opacity-75"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[var(--plum-dark)]/90 via-black/25 to-[var(--plum-dark)]/70" />

      {/* Animated Glowing Route SVG */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <path
          d="M 28 22 Q 48 38 42 56 T 66 82"
          className="glow-route-bg"
          pathLength={100}
          style={{
            strokeDasharray: 100,
            strokeDashoffset: 100 - ((step + 1) / 4) * 100,
            transition: 'stroke-dashoffset 0.7s ease-in-out',
          }}
        />
        <path
          d="M 28 22 Q 48 38 42 56 T 66 82"
          className="glow-route"
          pathLength={100}
          style={{
            strokeDasharray: '10 6',
            opacity: (step + 1) / 4,
            transition: 'opacity 0.5s ease-in-out',
          }}
        />
      </svg>

      {/* Center Mascot + Progress Card */}
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="relative z-10 flex w-[90%] max-w-md flex-col items-center gap-4 rounded-3xl bg-[var(--cream)]/95 p-6 text-center text-[var(--ink)] shadow-2xl backdrop-blur-md"
      >
        <motion.img
          key={step}
          src="/images/bear-mascot.jpg"
          alt="TripMate AI bear mascot"
          className="mascot-float h-32 w-32 rounded-3xl object-cover shadow-lg"
          initial={{ y: 12, scale: 0.92 }}
          animate={{ y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        />
        <div className="inline-flex items-center gap-2 rounded-full bg-[var(--plum)] px-3.5 py-1 text-xs font-semibold text-white">
          <span>Step {step + 1} / 4</span>
          <span>·</span>
          <span>{destination}</span>
        </div>
        <h2 className="text-xl font-bold">{STEPS[step].label}</h2>
        <p className="text-sm text-[var(--mut)]">{STEPS[step].sub}</p>

        {/* Progress Dots */}
        <div className="mt-1 flex w-full gap-2">
          {STEPS.map((s, idx) => (
            <div
              key={s.label}
              className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--cream-muted)]"
            >
              <motion.div
                className="h-full rounded-full bg-[var(--day-1)]"
                initial={{ width: 0 }}
                animate={{ width: idx <= step ? '100%' : '0%' }}
                transition={{ duration: 0.5 }}
              />
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
