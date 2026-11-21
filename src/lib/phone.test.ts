import { describe, expect, it } from 'vitest';
import { countries, regionForDialCode, splitE164, toE164 } from './phone';

describe('phone numbers with a country code', () => {
  it('composes E.164 from the country and a local number, dropping the trunk 0', () => {
    expect(toE164('94', '077 123 4567')).toBe('+94771234567');
    expect(toE164('44', '07700 900123')).toBe('+447700900123');
    expect(toE164('1', '(415) 555-0132')).toBe('+14155550132');
    // Italian numbers keep their leading 0.
    expect(toE164('39', '06 1234 5678')).toBe('+390612345678');
  });

  it('keeps a code typed into the number, with + or 00', () => {
    expect(toE164('94', '+44 7700 900123')).toBe('+447700900123');
    expect(toE164('94', '0044 7700 900123')).toBe('+447700900123');
  });

  it('refuses what cannot be a phone number', () => {
    expect(toE164('94', '12')).toBeNull();
    expect(toE164('94', '077 12a 4567')).toBeNull();
    expect(toE164('94', '')).toBeNull();
  });

  it('splits a stored number into its country and the rest, for editing', () => {
    expect(splitE164('+447700900123', '94')).toEqual({ region: 'GB', national: '7700900123' });
    expect(splitE164('+94771234567', '94')).toEqual({ region: 'LK', national: '771234567' });
    expect(splitE164('+14155550132', '94')).toEqual({ region: 'US', national: '4155550132' });
    expect(splitE164(null, '94')).toEqual({ region: 'LK', national: '' });
  });

  it('lists each country once, with the main country for a shared code', () => {
    const regions = countries().map((c) => c.region);
    expect(new Set(regions).size).toBe(regions.length);
    expect(regionForDialCode('1')).toBe('US');
    expect(regionForDialCode('44')).toBe('GB');
    expect(regionForDialCode('94')).toBe('LK');
  });
});
