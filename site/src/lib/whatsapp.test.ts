import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Trip } from './types';
import { WHATSAPP_IS_PLACEHOLDER, WHATSAPP_NUMBER, whatsappLink } from './whatsapp';

const trip: Trip = {
  id: 't',
  type: 'corporate',
  title: 'Goa team retreat',
  days: 3,
  blurb: '',
  lines: [{ label: 'Stay', amount: 10500, partnerEarning: 840 }],
  travel: { delhi: { amount: 8500, partnerEarning: 425, mode: 'Flight' } },
};

const text = (link: string) => new URL(link).searchParams.get('text') ?? '';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('whatsappLink', () => {
  it('carries no number at all when the env variable is not set, so WhatsApp asks whom to message', () => {
    expect(WHATSAPP_IS_PLACEHOLDER).toBe(true);
    expect(WHATSAPP_NUMBER).toBe('');
    const link = whatsappLink({ travellerType: 'solo', cityId: 'jaipur', budget: 25000 });
    expect(link).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(link).not.toContain('910000000000'); // the old fake number: a tap opened a stranger's chat
    expect(text(link)).toContain('From: Jaipur'); // the prefilled message is kept
  });

  it('opens the chat with the number from the env variable, digits only', async () => {
    vi.stubEnv('NEXT_PUBLIC_WHATSAPP_NUMBER', '+91 55500-00000');
    vi.resetModules();
    const set = await import('./whatsapp');
    expect(set.WHATSAPP_IS_PLACEHOLDER).toBe(false);
    expect(set.WHATSAPP_NUMBER).toBe('915550000000');
    expect(set.whatsappLink({ travellerType: 'all', cityId: 'delhi', budget: 100000 })).toMatch(
      /^https:\/\/wa\.me\/915550000000\?text=/,
    );
  });

  it('prefills city, budget and traveller type', () => {
    const message = text(whatsappLink({ travellerType: 'solo', cityId: 'jaipur', budget: 25000 }));
    expect(message).toContain('From: Jaipur');
    expect(message).toContain('Budget: ₹25,000 per person, door to door');
    expect(message).toContain('Travelling: Solo');
  });

  it('leaves the traveller type out when none is chosen', () => {
    const message = text(whatsappLink({ travellerType: 'all', cityId: 'delhi', budget: 100000 }));
    expect(message).not.toContain('Travelling');
  });

  it('prefills the trip with its door-to-door total and uses the trip’s own traveller type', () => {
    const message = text(whatsappLink({ travellerType: 'all', cityId: 'delhi', budget: 50000, trip }));
    expect(message).toContain('Trip: Goa team retreat (3 days, ₹19,000 per head from Delhi)');
    expect(message).toContain('Travelling: Corporate team');
    expect(message).toContain('Budget: ₹50,000 per head, door to door');
  });

  it('ends with the note when one is given', () => {
    const message = text(whatsappLink({ travellerType: 'solo', cityId: 'delhi', budget: 25000, note: 'Meet-up: Delhi to Rishikesh' }));
    expect(message.endsWith('\nMeet-up: Delhi to Rishikesh')).toBe(true);
  });
});
