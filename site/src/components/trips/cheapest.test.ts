import { describe, expect, it } from 'vitest';
import { filterTrips } from '@/lib/pricing';
import { BUDGET_MAX, clampBudget } from '@/lib/prefsState';
import type { Trip } from '@/lib/types';
import { budgetToFit, cheapestTrip } from './cheapest';

const trip = (id: string, type: Trip['type'], stay: number, travel: Trip['travel']): Trip => ({
  id,
  type,
  title: id,
  days: 3,
  blurb: '',
  lines: [{ label: 'Stay', amount: stay, partnerEarning: 0 }],
  travel,
});

const leg = (amount: number) => ({ amount, partnerEarning: 0, mode: 'Cab' as const });

const trips = [
  trip('solo-dear', 'solo', 9000, { delhi: leg(1000), jaipur: leg(100) }),
  trip('solo-cheap', 'solo', 6000, { delhi: leg(2400) }),
  trip('couple', 'couple', 3000, { delhi: leg(1000) }),
];

describe('cheapestTrip', () => {
  it('picks the lowest total for the type and city', () => {
    expect(cheapestTrip(trips, 'solo', 'delhi')).toEqual({ trip: trips[1], total: 8400 });
    expect(cheapestTrip(trips, 'all', 'delhi')).toEqual({ trip: trips[2], total: 4000 });
    expect(cheapestTrip(trips, 'solo', 'jaipur')).toEqual({ trip: trips[0], total: 9100 });
  });

  it('is null when no trip of that type leaves from the city', () => {
    expect(cheapestTrip(trips, 'couple', 'jaipur')).toBeNull();
    expect(cheapestTrip(trips, 'corporate', 'delhi')).toBeNull();
  });
});

describe('budgetToFit', () => {
  it('rounds up to the slider step', () => {
    expect(budgetToFit(8400)).toBe(9000);
    expect(budgetToFit(9000)).toBe(9000);
  });

  it('is null above the slider maximum', () => {
    expect(budgetToFit(BUDGET_MAX)).toBe(BUDGET_MAX);
    expect(budgetToFit(BUDGET_MAX + 1)).toBeNull();
  });

  it('gives a budget that survives setBudget and shows the cheapest trip', () => {
    const cheapest = cheapestTrip(trips, 'solo', 'delhi')!;
    const budget = clampBudget(budgetToFit(cheapest.total)!);
    expect(filterTrips(trips, { type: 'solo', cityId: 'delhi', budget })).toContain(cheapest.trip);
  });
});
