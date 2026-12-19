'use client';

import { motion } from 'framer-motion';
import { HERO_ANIMATIONS, type HeroState } from '@/three/HeroAnimation';

interface HeroCharacterProps {
  x: number;
  y: number;
  visible: boolean;
  state: HeroState;
  label?: string;
}

/**
 * Transparent overlay companion synchronized to MapLibre via map.project([lng, lat]).
 * Uses the 3D explorer bear mascot so it works cleanly even when WebGL context limits are hit.
 */
export function HeroCharacter({ x, y, visible, state, label }: HeroCharacterProps) {
  if (!visible) return null;
  const spec = HERO_ANIMATIONS[state];

  return (
    <div
      className="pointer-events-none absolute left-0 top-0 z-20"
      style={{
        transform: `translate(${x - 32}px, ${y - 78}px)`,
        transition: state === 'walking' ? 'transform 0.6s ease-out' : 'transform 0.08s linear',
      }}
    >
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="flex flex-col items-center"
      >
        <div className="mb-1 whitespace-nowrap rounded-full bg-[var(--cream)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--ink)] shadow">
          {label ?? spec.bubbleHint}
        </div>
        <img
          src="/images/bear-mascot.jpg"
          alt={`Hero (${spec.label})`}
          className={`h-14 w-14 rounded-full border-2 border-white object-cover shadow-xl ${spec.bounceClass}`}
        />
      </motion.div>
    </div>
  );
}
