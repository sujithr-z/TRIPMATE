export type HeroState = 'idle' | 'thinking' | 'walking' | 'celebrating' | 'exploring';

export interface HeroAnimationSpec {
  label: string;
  bounceClass: string;
  bubbleHint: string;
}

export const HERO_ANIMATIONS: Record<HeroState, HeroAnimationSpec> = {
  idle: {
    label: 'Idle',
    bounceClass: 'mascot-float',
    bubbleHint: 'Tap a day to explore!',
  },
  thinking: {
    label: 'Thinking',
    bounceClass: 'animate-pulse',
    bubbleHint: 'Thinking up your route…',
  },
  walking: {
    label: 'Walking',
    bounceClass: 'animate-bounce',
    bubbleHint: 'Heading to the next stop!',
  },
  celebrating: {
    label: 'Celebrating',
    bounceClass: 'animate-bounce',
    bubbleHint: 'Yay! Your trip is ready ✨',
  },
  exploring: {
    label: 'Exploring',
    bounceClass: 'mascot-float',
    bubbleHint: 'Looking around in 3D!',
  },
};
