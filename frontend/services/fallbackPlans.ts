import type { ItineraryPlan } from '@/types/planner';

/**
 * Hardcoded Kerala plans adapted from app/js/data.js.
 * Used strictly for offline/testing fallback when NEXT_PUBLIC_USE_FALLBACK_PLANS=true.
 */
export const FALLBACK_KERALA_PLANS: ItineraryPlan[] = [
  {
    id: 'plan-1',
    title: 'Backwaters & culture',
    summary: 'Heritage streets, calm houseboats, and coastal sunsets.',
    days: [
      {
        day_number: 1,
        place_name: 'Fort Kochi',
        description: 'Chinese nets & street art',
        emoji: '🏛️',
        colors: ['#f6d38b', '#e89a5b'],
      },
      {
        day_number: 2,
        place_name: 'Alleppey',
        description: 'Houseboat on the backwaters',
        emoji: '🛶',
        colors: ['#9bd9a8', '#2e9e5b'],
      },
      {
        day_number: 3,
        place_name: 'Kumarakom',
        description: 'Birds & sunset cruise',
        emoji: '🦜',
        colors: ['#a7d8f0', '#4a9ac4'],
      },
    ],
  },
  {
    id: 'plan-2',
    title: 'Hills & wildlife',
    summary: 'Misty tea estates, spice farms, and relaxing beaches.',
    days: [
      {
        day_number: 1,
        place_name: 'Munnar',
        description: 'Tea gardens & mist',
        emoji: '🍃',
        colors: ['#b4e3a0', '#4c9a3c'],
      },
      {
        day_number: 2,
        place_name: 'Thekkady',
        description: 'Spice farms & Periyar',
        emoji: '🐘',
        colors: ['#d9c68a', '#8a7a3a'],
      },
      {
        day_number: 3,
        place_name: 'Kovalam',
        description: 'Beach day',
        emoji: '🏖️',
        colors: ['#ffe3a3', '#4fb5d6'],
      },
    ],
  },
  {
    id: 'plan-3',
    title: 'Coast & trails',
    summary: 'Dramatic cliffs, waterfalls, and iconic coastal food.',
    days: [
      {
        day_number: 1,
        place_name: 'Varkala',
        description: 'Cliff walk & cafés',
        emoji: '🌅',
        colors: ['#ffc9a3', '#e86f5b'],
      },
      {
        day_number: 2,
        place_name: 'Wayanad',
        description: 'Waterfalls & trek',
        emoji: '⛰️',
        colors: ['#9ed3a8', '#2f6b47'],
      },
      {
        day_number: 3,
        place_name: 'Kozhikode',
        description: 'Beach & biryani',
        emoji: '🍛',
        colors: ['#f2d49b', '#c9803a'],
      },
    ],
  },
];

export function isFallbackEnabled(): boolean {
  return process.env.NEXT_PUBLIC_USE_FALLBACK_PLANS === 'true';
}
