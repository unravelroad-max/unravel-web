import { filterTrips, tripTotal } from '@/lib/pricing';
import { BUDGET_MAX, BUDGET_STEP } from '@/lib/prefsState';
import type { TravellerFilter, Trip } from '@/lib/types';

/** The lowest door-to-door trip of this type from this city, or null if there is none. */
export function cheapestTrip(
  trips: Trip[],
  type: TravellerFilter,
  cityId: string,
): { trip: Trip; total: number } | null {
  let best: { trip: Trip; total: number } | null = null;
  for (const trip of filterTrips(trips, { type, cityId, budget: Infinity })) {
    const total = tripTotal(trip, cityId);
    if (!best || total < best.total) best = { trip, total };
  }
  return best;
}

/**
 * The smallest slider budget that fits this total, or null if the slider cannot reach it.
 * setBudget rounds to the nearest step, so ₹8,400 would snap down to ₹8,000 and still not fit: round up first.
 */
export function budgetToFit(total: number): number | null {
  const budget = Math.ceil(total / BUDGET_STEP) * BUDGET_STEP;
  return budget <= BUDGET_MAX ? budget : null;
}
