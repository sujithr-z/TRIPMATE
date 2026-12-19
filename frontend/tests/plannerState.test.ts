import { describe, expect, it } from 'vitest';
import {
  createInitialPlannerState,
  parseBudget,
  selectPlan,
  updateTripRequest,
} from '@/services/plannerState';
import { FALLBACK_KERALA_PLANS } from '@/services/fallbackPlans';

describe('plannerState', () => {
  it('initializes with empty tripRequest and INR default currency', () => {
    const state = createInitialPlannerState();
    expect(state.tripRequest.destination).toBeNull();
    expect(state.tripRequest.currency).toBe('INR');
    expect(state.plans).toBeNull();
    expect(state.selectedPlanIndex).toBeNull();
    expect(state.isLoading).toBe(false);
  });

  it('updates tripRequest fields without mutating previous state', () => {
    const initial = createInitialPlannerState();
    const updated = updateTripRequest(initial, {
      destination: 'Kerala',
      duration_days: 4,
      budget: 30000,
      travel_style: 'friends',
    });

    expect(initial.tripRequest.destination).toBeNull();
    expect(updated.tripRequest.destination).toBe('Kerala');
    expect(updated.tripRequest.duration_days).toBe(4);
    expect(updated.tripRequest.budget).toBe(30000);
    expect(updated.tripRequest.travel_style).toBe('friends');
  });

  it('selects a valid plan index and ignores out-of-range indices', () => {
    const withPlans = {
      ...createInitialPlannerState(),
      plans: FALLBACK_KERALA_PLANS,
    };

    const selected = selectPlan(withPlans, 1);
    expect(selected.selectedPlanIndex).toBe(1);

    const unchanged = selectPlan(selected, 99);
    expect(unchanged.selectedPlanIndex).toBe(1);
  });

  it('parses valid positive budgets and rejects zero or non-numeric values', () => {
    expect(parseBudget('30,000')).toBe(30000);
    expect(parseBudget('0')).toBeNull();
    expect(parseBudget('-500')).toBeNull();
    expect(parseBudget('abc')).toBeNull();
  });
});
