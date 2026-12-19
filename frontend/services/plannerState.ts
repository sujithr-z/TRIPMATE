import type { ItineraryPlan, TravelStyle, TripRequest } from '@/types/planner';

export interface PlannerState {
  tripRequest: TripRequest;
  plans: ItineraryPlan[] | null;
  selectedPlanIndex: number | null;
  isLoading: boolean;
  error: string | null;
  lastMessage: string | null;
}

export function createInitialPlannerState(): PlannerState {
  return {
    tripRequest: {
      destination: null,
      start_date: null,
      end_date: null,
      duration_days: null,
      budget: null,
      currency: 'INR',
      travel_style: null,
    },
    plans: null,
    selectedPlanIndex: null,
    isLoading: false,
    error: null,
    lastMessage: null,
  };
}

export function updateTripRequest(
  state: PlannerState,
  patch: Partial<TripRequest>
): PlannerState {
  return {
    ...state,
    tripRequest: { ...state.tripRequest, ...patch },
  };
}

export function selectPlan(state: PlannerState, index: number): PlannerState {
  if (!state.plans || index < 0 || index >= state.plans.length) {
    return state;
  }
  return {
    ...state,
    selectedPlanIndex: index,
  };
}

export function parseBudget(raw: string): number | null {
  const num = Number(raw.replace(/,/g, '').trim());
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }
  return num;
}

export function isValidTravelStyle(value: string): value is TravelStyle {
  return value === 'friends' || value === 'couple' || value === 'family' || value === 'alone';
}
