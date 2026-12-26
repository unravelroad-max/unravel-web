import type { TravellerFilter } from './types';

export const SITE = {
  name: 'Unraveled Road',
  domain: 'unraveledroad.com',
  // PLACEHOLDER: the founder has not given the cab company's name yet.
  cabCompany: '[Cab company name]',
} as const;

export const TRAVELLER_LABEL: Record<TravellerFilter, string> = {
  all: 'All',
  solo: 'Solo',
  couple: 'Couple',
  corporate: 'Corporate',
};

/** Prices are per person, except corporate trips which read "per head". */
export function perPerson(type: TravellerFilter): 'per person' | 'per head' {
  return type === 'corporate' ? 'per head' : 'per person';
}
