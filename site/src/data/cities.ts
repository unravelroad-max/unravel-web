import type { City } from '@/lib/types';

// PLACEHOLDER list: the founder still has to confirm the real departure cities.
export const cities: City[] = [
  { id: 'delhi', name: 'Delhi' },
  { id: 'chandigarh', name: 'Chandigarh' },
  { id: 'mumbai', name: 'Mumbai' },
  { id: 'bengaluru', name: 'Bengaluru' },
  { id: 'jaipur', name: 'Jaipur' },
];

export const DEFAULT_CITY_ID = 'delhi';

export function cityName(cityId: string): string {
  return cities.find((c) => c.id === cityId)?.name ?? cityId;
}
