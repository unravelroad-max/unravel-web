import type { TravellerFilter, Trip } from './types';

function travelFrom(trip: Trip, cityId: string) {
  const leg = trip.travel[cityId];
  // A missing leg must never be priced as free travel: the total is a promise.
  if (!leg) throw new Error(`Trip "${trip.id}" has no travel from "${cityId}"`);
  return leg;
}

/** Door-to-door price per person from the given city, in rupees. */
export function tripTotal(trip: Trip, cityId: string): number {
  return trip.lines.reduce((sum, line) => sum + line.amount, travelFrom(trip, cityId).amount);
}

/** What partners pay Unraveled Road on this trip from the given city, in rupees. */
export function tripEarning(trip: Trip, cityId: string): number {
  return trip.lines.reduce((sum, line) => sum + line.partnerEarning, travelFrom(trip, cityId).partnerEarning);
}

export type TripFilter = { type: TravellerFilter; cityId: string; budget: number };

/** Trips of the chosen type whose door-to-door total from the city fits the budget (budget included). */
export function filterTrips(trips: Trip[], { type, cityId, budget }: TripFilter): Trip[] {
  return trips.filter(
    (trip) =>
      (type === 'all' || trip.type === type) && cityId in trip.travel && tripTotal(trip, cityId) <= budget,
  );
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** Whole rupees in Indian grouping: 100000 -> "₹1,00,000". */
export function formatINR(n: number): string {
  return `₹${inr.format(n)}`;
}
