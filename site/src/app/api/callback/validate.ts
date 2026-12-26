import { trips } from '@/data/trips';
import { BUDGET_MAX, BUDGET_MIN, isCity, isType } from '@/lib/prefsState';
import type { TravellerFilter } from '@/lib/types';

// Shared by the route and the form, so both accept exactly the same input.

export const CALLBACK_TIMES = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
  { value: 'anytime', label: 'Any time' },
] as const;

export type CallbackTime = (typeof CALLBACK_TIMES)[number]['value'];
export type CallbackField = 'name' | 'phone' | 'time' | 'tripId';

export type CallbackLead = {
  name: string;
  /** Ten digits, no country code. */
  phone: string;
  time: CallbackTime;
  tripId?: string;
  /** What the visitor had chosen on the page: the same three values the URL carries as for, from and budget. */
  travellerType?: TravellerFilter;
  cityId?: string;
  budget?: number;
};

export const NAME_MIN = 2;
export const NAME_MAX = 60;

// Letters in any script, then letters, spaces, dots, apostrophes and hyphens.
// No digits or symbols: the name lands in someone's sheet or chat, so no "=formula" and no links.
// Built from a string because the shared tsconfig has no target, and tsc then refuses the /u flag on a literal.
const NAME = new RegExp("^[\\p{L}\\p{M}][\\p{L}\\p{M} .'-]*$", 'u');

/** Trimmed name with single spaces, or null if it is not a plausible name. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().replace(/\s+/g, ' ');
  return name.length >= NAME_MIN && name.length <= NAME_MAX && NAME.test(name) ? name : null;
}

/**
 * Ten-digit Indian mobile number, or null. Accepts the ways people type it:
 * "98765 43210", "+91 98765-43210", "098765 43210".
 */
export function cleanPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const typed = raw.trim();
  if (!/^\+?[\d\s-]+$/.test(typed)) return null;
  let digits = typed.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0') && !typed.startsWith('+')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** For logs: only the last two digits survive. */
export function maskPhone(phone: string): string {
  return phone.slice(0, -2).replace(/\d/g, 'x') + phone.slice(-2);
}

export function validateCallback(
  body: unknown,
): { ok: true; lead: CallbackLead } | { ok: false; fields: CallbackField[] } {
  const input = (typeof body === 'object' && body !== null && !Array.isArray(body) ? body : {}) as Record<
    string,
    unknown
  >;
  const fields: CallbackField[] = [];

  const name = cleanName(input.name);
  if (!name) fields.push('name');

  const phone = cleanPhone(input.phone);
  if (!phone) fields.push('phone');

  const time = CALLBACK_TIMES.find((t) => t.value === input.time)?.value;
  if (!time) fields.push('time');

  // The trip is optional, but if one is named it must be one of ours.
  const noTrip = input.tripId === undefined || input.tripId === null;
  const tripId = trips.find((t) => t.id === input.tripId)?.id;
  if (!noTrip && !tripId) fields.push('tripId');

  // The visitor's choices are context for the caller, never a reason to lose the lead: one that is not ours
  // (an old page, or someone posting by hand) is dropped, and nothing typed freely is passed on.
  const context = (
    typeof input.context === 'object' && input.context !== null && !Array.isArray(input.context) ? input.context : {}
  ) as Record<string, unknown>;
  const { travellerType, cityId, budget } = context;

  if (!name || !phone || !time || fields.length > 0) return { ok: false, fields };
  return {
    ok: true,
    lead: {
      name,
      phone,
      time,
      ...(tripId ? { tripId } : {}),
      ...(isType(travellerType) ? { travellerType } : {}),
      ...(isCity(cityId) ? { cityId } : {}),
      ...(typeof budget === 'number' && Number.isInteger(budget) && budget >= BUDGET_MIN && budget <= BUDGET_MAX
        ? { budget }
        : {}),
    },
  };
}
