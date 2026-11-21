import { describe, expect, it } from 'vitest';
import { formatMoney, minorToInput, parseMoney } from './format';

describe('money', () => {
  it('parses amounts as text into minor units', () => {
    expect(parseMoney('2500', 'LKR')).toBe(250000);
    expect(parseMoney('2,500.5', 'LKR')).toBe(250050);
    expect(parseMoney('0.07', 'LKR')).toBe(7);
    expect(parseMoney('19.99', 'USD')).toBe(1999);
  });

  it('rejects negatives, junk and too many decimals', () => {
    expect(parseMoney('-1', 'LKR')).toBeNull();
    expect(parseMoney('abc', 'LKR')).toBeNull();
    expect(parseMoney('1.234', 'LKR')).toBeNull();
  });

  it('formats minor units with the currency code', () => {
    // Intl separates the code with a non-breaking space.
    expect(formatMoney(250000, 'LKR')).toBe('LKR\u00a02,500.00');
    expect(minorToInput(250050, 'LKR')).toBe('2500.50');
  });
});
