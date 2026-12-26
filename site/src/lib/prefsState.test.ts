import { describe, expect, it } from 'vitest';
import { clampBudget, DEFAULT_PREFS, readPrefs, writeQuery } from './prefsState';

const saved = JSON.stringify({ travellerType: 'couple', cityId: 'mumbai', budget: 40000, hasOnboarded: true });

describe('readPrefs', () => {
  it('gives the defaults on a first visit', () => {
    expect(readPrefs('', null)).toEqual({
      travellerType: 'all',
      cityId: 'delhi',
      budget: 100000,
      hasOnboarded: false,
    });
  });

  it('reads the URL query', () => {
    expect(readPrefs('?for=solo&from=jaipur&budget=25000', null)).toEqual({
      travellerType: 'solo',
      cityId: 'jaipur',
      budget: 25000,
      hasOnboarded: false,
    });
  });

  it('reads what was saved earlier', () => {
    expect(readPrefs('', saved)).toEqual({
      travellerType: 'couple',
      cityId: 'mumbai',
      budget: 40000,
      hasOnboarded: true,
    });
  });

  it('lets the URL win over saved values, one value at a time', () => {
    expect(readPrefs('?for=solo', saved)).toEqual({
      travellerType: 'solo',
      cityId: 'mumbai',
      budget: 40000,
      hasOnboarded: true,
    });
  });

  it('ignores values it does not know', () => {
    expect(readPrefs('?for=family&from=pune&budget=lots', null)).toEqual(DEFAULT_PREFS);
    expect(readPrefs('?budget=', null)).toEqual(DEFAULT_PREFS);
  });

  it('ignores broken saved data', () => {
    expect(readPrefs('', 'not json')).toEqual(DEFAULT_PREFS);
    expect(readPrefs('', 'null')).toEqual(DEFAULT_PREFS);
    expect(readPrefs('', '{"travellerType":7,"cityId":"pune","budget":"x","hasOnboarded":"yes"}')).toEqual(
      DEFAULT_PREFS,
    );
  });

  it('never takes the onboarded flag from the URL', () => {
    expect(readPrefs('?hasOnboarded=true', null).hasOnboarded).toBe(false);
  });
});

describe('clampBudget', () => {
  it.each([
    [999999, 100000],
    [10, 5000],
    [-5, 5000],
    [25400, 25000],
    [25500, 26000],
    [5000, 5000],
    [100000, 100000],
  ])('turns %d into %d', (input, expected) => {
    expect(clampBudget(input)).toBe(expected);
  });
});

describe('writeQuery', () => {
  const solo = { travellerType: 'solo', cityId: 'delhi', budget: 25000, hasOnboarded: true } as const;

  it('writes the three values', () => {
    expect(writeQuery('', solo)).toBe('?for=solo&from=delhi&budget=25000');
  });

  it('keeps the URL clean while everything is at its default', () => {
    expect(writeQuery('', DEFAULT_PREFS)).toBe('');
    expect(writeQuery('?for=solo&from=delhi&budget=25000', { ...DEFAULT_PREFS, hasOnboarded: true })).toBe('');
  });

  it('keeps other query parameters', () => {
    expect(writeQuery('?utm_source=insta&for=couple', solo)).toBe(
      '?utm_source=insta&for=solo&from=delhi&budget=25000',
    );
    expect(writeQuery('?utm_source=insta&for=couple', DEFAULT_PREFS)).toBe('?utm_source=insta');
  });

  it('round-trips through readPrefs', () => {
    expect(readPrefs(writeQuery('', solo), null)).toEqual({ ...solo, hasOnboarded: false });
  });
});
