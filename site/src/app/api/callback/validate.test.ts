import { describe, expect, it } from 'vitest';
import { trips } from '@/data/trips';
import { cleanName, cleanPhone, maskPhone, validateCallback } from './validate';

const good = { name: 'Asha Verma', phone: '9876543210', time: 'evening' };

describe('cleanPhone', () => {
  it('accepts a ten-digit Indian mobile number however it is typed', () => {
    for (const typed of ['9876543210', ' 98765 43210 ', '+91 98765-43210', '919876543210', '098765 43210']) {
      expect(cleanPhone(typed)).toBe('9876543210');
    }
  });

  it('rejects everything else', () => {
    for (const bad of [
      '',
      '987654321', // nine digits
      '98765432100', // eleven digits
      '5876543210', // Indian mobiles start with 6 to 9
      '+1 9876543210',
      '+098765 43210',
      '98765abc10',
      '9876543210;drop',
      9876543210,
      null,
      undefined,
    ]) {
      expect(cleanPhone(bad)).toBeNull();
    }
  });
});

describe('cleanName', () => {
  it('trims and collapses spaces', () => {
    expect(cleanName('  Asha   Verma ')).toBe('Asha Verma');
  });

  it('accepts names in Indian scripts and with dots, apostrophes and hyphens', () => {
    for (const name of ['आशा वर्मा', 'K. Mary-Anne D’Souza'.replace('’', "'"), 'Li']) {
      expect(cleanName(name)).toBe(name);
    }
  });

  it('rejects names that are too short, too long, or not names', () => {
    for (const bad of ['', ' A ', 'x'.repeat(61), '=HYPERLINK("x")', 'Asha http://x.in', 'Asha\nVerma<script>', 42, null]) {
      expect(cleanName(bad)).toBeNull();
    }
  });
});

describe('maskPhone', () => {
  it('keeps only the last two digits', () => {
    expect(maskPhone('9876543210')).toBe('xxxxxxxx10');
  });
});

describe('validateCallback', () => {
  it('returns a trimmed lead and nothing the visitor did not need to send', () => {
    const result = validateCallback({ ...good, name: ' Asha Verma ', phone: '+91 98765 43210', extra: 'ignored' });
    expect(result).toEqual({ ok: true, lead: good });
  });

  it('keeps a trip id that exists', () => {
    const result = validateCallback({ ...good, tripId: trips[0].id });
    expect(result).toEqual({ ok: true, lead: { ...good, tripId: trips[0].id } });
  });

  it('names every field that is wrong', () => {
    expect(validateCallback({ name: 'A', phone: '12345', time: 'midnight', tripId: 'not-a-trip' })).toEqual({
      ok: false,
      fields: ['name', 'phone', 'time', 'tripId'],
    });
  });

  it('rejects a trip id of the wrong type', () => {
    expect(validateCallback({ ...good, tripId: 7 })).toEqual({ ok: false, fields: ['tripId'] });
  });

  it('keeps the visitor\'s choices when each is one of ours', () => {
    const context = { travellerType: 'corporate', cityId: 'mumbai', budget: 20000 };
    expect(validateCallback({ ...good, context })).toEqual({ ok: true, lead: { ...good, ...context } });
    // 'all' is what the switch holds before a type is picked.
    expect(validateCallback({ ...good, context: { travellerType: 'all' } })).toEqual({
      ok: true,
      lead: { ...good, travellerType: 'all' },
    });
  });

  it('drops a choice it does not know, and keeps the lead and the other choices', () => {
    const known = { travellerType: 'solo', cityId: 'delhi', budget: 25000 };
    for (const [key, values] of [
      ['travellerType', ['family', 'Solo', '', 3, null, ['solo']]],
      ['cityId', ['pune', 'Mumbai', '=HYPERLINK("x")', 'https://x.in', 7, null]],
      ['budget', [4999, 100001, 20000.5, '20000', -20000, NaN, Infinity, null, 'a lot']],
    ] as const) {
      for (const value of values) {
        const result = validateCallback({ ...good, context: { ...known, [key]: value } });
        const rest: Record<string, unknown> = { ...known };
        delete rest[key];
        expect(result, `${key} = ${JSON.stringify(value)}`).toEqual({ ok: true, lead: { ...good, ...rest } });
      }
    }
  });

  it('ignores a context that is not an object, and choices sent outside it', () => {
    for (const context of ['solo from mumbai', 20000, null, ['solo', 'mumbai', 20000]]) {
      expect(validateCallback({ ...good, context })).toEqual({ ok: true, lead: good });
    }
    expect(validateCallback({ ...good, travellerType: 'solo', cityId: 'mumbai', budget: 20000 })).toEqual({
      ok: true,
      lead: good,
    });
  });

  it('accepts the two ends of the slider as a budget', () => {
    for (const budget of [5000, 100000]) {
      expect(validateCallback({ ...good, context: { budget } })).toEqual({ ok: true, lead: { ...good, budget } });
    }
  });

  it('rejects bodies that are not an object', () => {
    for (const body of [null, undefined, 'text', 12, [good]]) {
      expect(validateCallback(body)).toEqual({ ok: false, fields: ['name', 'phone', 'time'] });
    }
  });
});
