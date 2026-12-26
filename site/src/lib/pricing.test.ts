import { describe, expect, it } from 'vitest';
import { cities } from '@/data/cities';
import { trips } from '@/data/trips';
import { filterTrips, formatINR, tripEarning, tripTotal } from './pricing';
import type { Trip } from './types';

const spiti: Trip = {
  id: 't-spiti',
  type: 'solo',
  title: 'Spiti',
  days: 7,
  blurb: '',
  lines: [
    { label: 'Stay', amount: 8400, partnerEarning: 840 },
    { label: 'Food', amount: 4200, partnerEarning: 210 },
    { label: 'Activities', amount: 4900, partnerEarning: 343 },
  ],
  travel: {
    delhi: { amount: 7000, partnerEarning: 350, mode: 'Cab' },
    mumbai: { amount: 14500, partnerEarning: 725, mode: 'Flight' },
  },
};

const udaipur: Trip = {
  id: 't-udaipur',
  type: 'couple',
  title: 'Udaipur',
  days: 3,
  blurb: '',
  lines: [{ label: 'Stay', amount: 13500, partnerEarning: 1350 }],
  travel: { delhi: { amount: 6000, partnerEarning: 300, mode: 'Cab' } },
};

describe('tripTotal', () => {
  it('adds every cost line and the travel from the chosen city', () => {
    expect(tripTotal(spiti, 'delhi')).toBe(24500);
  });

  it('changes with the departure city', () => {
    expect(tripTotal(spiti, 'mumbai')).toBe(32000);
  });

  it('refuses to price a city the trip has no travel for', () => {
    expect(() => tripTotal(spiti, 'pune')).toThrow(/pune/);
  });
});

describe('tripEarning', () => {
  it('adds partner earnings from every line and the travel', () => {
    expect(tripEarning(spiti, 'delhi')).toBe(1743);
  });

  it('changes with the departure city', () => {
    expect(tripEarning(spiti, 'mumbai')).toBe(2118);
  });
});

describe('filterTrips', () => {
  const all = [spiti, udaipur];

  it('keeps a trip whose total equals the budget', () => {
    expect(filterTrips(all, { type: 'all', cityId: 'delhi', budget: 24500 })).toEqual([spiti, udaipur]);
  });

  it('drops a trip that is one rupee over the budget', () => {
    expect(filterTrips(all, { type: 'all', cityId: 'delhi', budget: 24499 })).toEqual([udaipur]);
  });

  it('keeps only the chosen traveller type', () => {
    expect(filterTrips(all, { type: 'couple', cityId: 'delhi', budget: 100000 })).toEqual([udaipur]);
  });

  it('prices against the chosen city', () => {
    expect(filterTrips(all, { type: 'solo', cityId: 'mumbai', budget: 30000 })).toEqual([]);
  });

  it('leaves out trips that cannot start from the chosen city', () => {
    expect(filterTrips(all, { type: 'all', cityId: 'mumbai', budget: 100000 })).toEqual([spiti]);
  });
});

describe('formatINR', () => {
  it.each([
    [0, '₹0'],
    [950, '₹950'],
    [8500, '₹8,500'],
    [24500, '₹24,500'],
    [100000, '₹1,00,000'],
    [1250000, '₹12,50,000'],
    [10000000, '₹1,00,00,000'],
  ])('formats %d as %s', (n, expected) => {
    expect(formatINR(n)).toBe(expected);
  });

  it('rounds to whole rupees', () => {
    expect(formatINR(1749.5)).toBe('₹1,750');
  });
});

describe('trip data', () => {
  it('has 12 trips, 4 for each traveller type', () => {
    expect(trips).toHaveLength(12);
    for (const type of ['solo', 'couple', 'corporate']) {
      expect(trips.filter((t) => t.type === type)).toHaveLength(4);
    }
  });

  it('gives every trip unique id, Stay, Food and Activities lines, and travel from every city', () => {
    expect(new Set(trips.map((t) => t.id)).size).toBe(trips.length);
    for (const trip of trips) {
      expect(trip.lines.map((l) => l.label)).toEqual(['Stay', 'Food', 'Activities']);
      expect(Object.keys(trip.travel).sort()).toEqual(cities.map((c) => c.id).sort());
    }
  });

  it('keeps every partner earning between 5% and 10% of its amount', () => {
    for (const trip of trips) {
      for (const cost of [...trip.lines, ...Object.values(trip.travel)]) {
        expect(cost.amount).toBeGreaterThan(0);
        expect(cost.partnerEarning).toBeGreaterThanOrEqual(cost.amount * 0.05);
        expect(cost.partnerEarning).toBeLessThanOrEqual(cost.amount * 0.1);
      }
    }
  });

  it('keeps every trip within the ₹1,00,000 slider from every city', () => {
    for (const trip of trips) {
      for (const city of cities) {
        expect(tripTotal(trip, city.id)).toBeLessThanOrEqual(100000);
      }
    }
  });
});
