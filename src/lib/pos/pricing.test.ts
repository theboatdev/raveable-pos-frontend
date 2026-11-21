import { describe, expect, it } from 'vitest';
import { computeTotals } from './pricing';

const lines = [
  { unitPriceMinor: 250000, quantity: 2 },
  { unitPriceMinor: 99999, quantity: 1 },
];

/** Same fixtures as backend test/domain.test.js: the two must agree to the cent. */
describe('computeTotals', () => {
  it('adds lines with no discount and no tax', () => {
    expect(
      computeTotals({ lines, discount: null, tax: { ratePercent: 0, pricesIncludeTax: true } }),
    ).toEqual({ subtotalMinor: 599999, discountMinor: 0, taxMinor: 0, totalMinor: 599999 });
  });

  it('takes a percentage off, rounding to the minor unit', () => {
    expect(
      computeTotals({
        lines,
        discount: { type: 'percent', value: 12.5 },
        tax: { ratePercent: 0, pricesIncludeTax: true },
      }),
    ).toMatchObject({ discountMinor: 75000, totalMinor: 524999 });
  });

  it('caps a fixed discount at the subtotal', () => {
    expect(
      computeTotals({
        lines: [{ unitPriceMinor: 1000, quantity: 1 }],
        discount: { type: 'fixed', value: 5000 },
        tax: { ratePercent: 18, pricesIncludeTax: false },
      }),
    ).toEqual({ subtotalMinor: 1000, discountMinor: 1000, taxMinor: 0, totalMinor: 0 });
  });

  it('works out tax already included in the price', () => {
    expect(
      computeTotals({ lines, discount: null, tax: { ratePercent: 18, pricesIncludeTax: true } }),
    ).toEqual({ subtotalMinor: 599999, discountMinor: 0, taxMinor: 91525, totalMinor: 599999 });
  });

  it('adds tax on top after the discount', () => {
    expect(
      computeTotals({
        lines,
        discount: { type: 'fixed', value: 99999 },
        tax: { ratePercent: 18, pricesIncludeTax: false },
      }),
    ).toEqual({ subtotalMinor: 599999, discountMinor: 99999, taxMinor: 90000, totalMinor: 590000 });
  });
});
