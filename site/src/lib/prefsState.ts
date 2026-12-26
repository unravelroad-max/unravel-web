// Pure helpers behind prefs.tsx: defaults, and reading/writing the URL query and saved JSON.
// Both inputs come from outside the app, so every value is checked before use.
import { cities, DEFAULT_CITY_ID } from '@/data/cities';
import type { TravellerFilter } from './types';

export const BUDGET_MIN = 5000;
export const BUDGET_MAX = 100000;
export const BUDGET_STEP = 1000;

export type PrefsState = {
  travellerType: TravellerFilter;
  cityId: string;
  /** Door to door, per person, in rupees. */
  budget: number;
  hasOnboarded: boolean;
};

export const DEFAULT_PREFS: PrefsState = {
  travellerType: 'all',
  cityId: DEFAULT_CITY_ID,
  budget: BUDGET_MAX,
  hasOnboarded: false,
};

const TYPES: readonly unknown[] = ['all', 'solo', 'couple', 'corporate'];
export const isType = (v: unknown): v is TravellerFilter => TYPES.includes(v);
export const isCity = (v: unknown): v is string => cities.some((c) => c.id === v);

/** Snap to the slider's step and keep inside its range. */
export function clampBudget(n: number): number {
  return Math.min(BUDGET_MAX, Math.max(BUDGET_MIN, Math.round(n / BUDGET_STEP) * BUDGET_STEP));
}

/** Saved prefs (localStorage JSON) overlaid by the URL query. Anything invalid falls back. */
export function readPrefs(search: string, stored: string | null): PrefsState {
  const prefs = { ...DEFAULT_PREFS };

  let saved: Record<string, unknown> = {};
  try {
    saved = (stored && JSON.parse(stored)) || {};
  } catch {
    // broken saved data: start from the defaults
  }
  if (isType(saved.travellerType)) prefs.travellerType = saved.travellerType;
  if (isCity(saved.cityId)) prefs.cityId = saved.cityId;
  if (typeof saved.budget === 'number' && Number.isFinite(saved.budget)) prefs.budget = clampBudget(saved.budget);
  if (saved.hasOnboarded === true) prefs.hasOnboarded = true;

  const query = new URLSearchParams(search);
  const type = query.get('for');
  const city = query.get('from');
  const budget = query.get('budget');
  if (isType(type)) prefs.travellerType = type;
  if (isCity(city)) prefs.cityId = city;
  if (budget && /^\d+$/.test(budget)) prefs.budget = clampBudget(Number(budget));

  return prefs;
}

/**
 * The query string ('' or '?a=b') that mirrors the prefs, keeping unrelated parameters.
 * While all three values are at their defaults the URL stays clean.
 */
export function writeQuery(search: string, prefs: PrefsState): string {
  const query = new URLSearchParams(search);
  const isDefault =
    prefs.travellerType === DEFAULT_PREFS.travellerType &&
    prefs.cityId === DEFAULT_PREFS.cityId &&
    prefs.budget === DEFAULT_PREFS.budget;
  if (isDefault) {
    for (const key of ['for', 'from', 'budget']) query.delete(key);
  } else {
    query.set('for', prefs.travellerType);
    query.set('from', prefs.cityId);
    query.set('budget', String(prefs.budget));
  }
  const out = query.toString();
  return out ? `?${out}` : '';
}
