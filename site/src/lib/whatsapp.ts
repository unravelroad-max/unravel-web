import { cityName } from '@/data/cities';
import { formatINR, tripTotal } from './pricing';
import { perPerson, SITE } from './site';
import type { TravellerFilter, Trip } from './types';

// PLACEHOLDER: empty until NEXT_PUBLIC_WHATSAPP_NUMBER is set (country code + number).
// There is no stand-in number: any made-up one could be a stranger's phone.
export const WHATSAPP_NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
/** True while the real number is missing: links then carry no number, and WhatsApp asks the person whom to message. */
export const WHATSAPP_IS_PLACEHOLDER = !WHATSAPP_NUMBER;

const TRAVELLING = { solo: 'Solo', couple: 'Couple', corporate: 'Corporate team' } as const;

export type WhatsAppContext = {
  travellerType: TravellerFilter;
  cityId: string;
  budget: number;
  trip?: Trip;
  /** One extra line at the end of the message, e.g. the meet-up being asked about. */
  note?: string;
};

/** wa.me link with the visitor's choices (and the trip, if any) prefilled. With no number set it is "https://wa.me/?text=...". */
export function whatsappLink({ travellerType, cityId, budget, trip, note }: WhatsAppContext): string {
  const type = trip?.type ?? travellerType;
  const city = cityName(cityId);
  const lines = [
    `Hi ${SITE.name}, I want to plan a trip.`,
    trip &&
      `Trip: ${trip.title} (${trip.days} days, ${formatINR(tripTotal(trip, cityId))} ${perPerson(type)} from ${city})`,
    type !== 'all' && `Travelling: ${TRAVELLING[type]}`,
    `From: ${city}`,
    `Budget: ${formatINR(budget)} ${perPerson(type)}, door to door`,
    note,
  ].filter(Boolean);
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}
