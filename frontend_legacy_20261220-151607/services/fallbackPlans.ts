import type { ItineraryPlan } from '@/types/planner';

/**
 * Hardcoded Kerala plans adapted from app/js/data.js with real WGS84 [lng, lat] coordinates.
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
        colors: ['#6b4fa8', '#3b1d2e'],
        coordinates: [76.2425, 9.9658],
      },
      {
        day_number: 2,
        place_name: 'Alleppey',
        description: 'Houseboat on the backwaters',
        emoji: '🛶',
        colors: ['#2c6eb5', '#1d406b'],
        coordinates: [76.3388, 9.4981],
      },
      {
        day_number: 3,
        place_name: 'Kumarakom',
        description: 'Birds & sunset cruise',
        emoji: '🦜',
        colors: ['#2d8a64', '#164d36'],
        coordinates: [76.4301, 9.6175],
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
        colors: ['#2d8a64', '#164d36'],
        coordinates: [77.0595, 10.0889],
      },
      {
        day_number: 2,
        place_name: 'Thekkady',
        description: 'Spice farms & Periyar',
        emoji: '🐘',
        colors: ['#6b4fa8', '#3b1d2e'],
        coordinates: [77.1615, 9.6031],
      },
      {
        day_number: 3,
        place_name: 'Kovalam',
        description: 'Beach day',
        emoji: '🏖️',
        colors: ['#2c6eb5', '#1d406b'],
        coordinates: [76.9784, 8.4004],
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
        colors: ['#6b4fa8', '#3b1d2e'],
        coordinates: [76.7163, 8.7379],
      },
      {
        day_number: 2,
        place_name: 'Wayanad',
        description: 'Waterfalls & trek',
        emoji: '⛰️',
        colors: ['#2d8a64', '#164d36'],
        coordinates: [76.132, 11.6854],
      },
      {
        day_number: 3,
        place_name: 'Kozhikode',
        description: 'Beach & biryani',
        emoji: '🍛',
        colors: ['#2c6eb5', '#1d406b'],
        coordinates: [75.7804, 11.2588],
      },
    ],
  },
];

export function isFallbackEnabled(): boolean {
  return process.env.NEXT_PUBLIC_USE_FALLBACK_PLANS === 'true';
}
