import { describe, expect, it } from 'vitest';
import { previewRefund, type RefundPreviewOrder } from './refunds';

// The same cases as the API's test/refunds.test.js: the two must agree.
const order = (overrides: Partial<RefundPreviewOrder> = {}): RefundPreviewOrder => ({
  lines: [
    { ticketTypeId: 'ga', unitPriceMinor: 1000 },
    { ticketTypeId: 'vip', unitPriceMinor: 3000 },
  ],
  tickets: [
    { code: 'G1', ticketTypeId: 'ga' },
    { code: 'G2', ticketTypeId: 'ga' },
    { code: 'G3', ticketTypeId: 'ga' },
    { code: 'V1', ticketTypeId: 'vip' },
  ],
  subtotalMinor: 6000,
  discountMinor: 0,
  taxMinor: 0,
  pricesIncludeTax: true,
  totalMinor: 6000,
  refundedMinor: 0,
  ...overrides,
});

describe('previewing a partial refund', () => {
  it('refunds the tickets at their price with no discount or tax', () => {
    expect(previewRefund(order(), ['G1', 'V1'])).toEqual({
      amountMinor: 4000,
      ticketCount: 2,
      final: false,
    });
  });

  it('takes off the discount share and adds tax charged on top', () => {
    const discounted = order({
      discountMinor: 600,
      taxMinor: 432,
      pricesIncludeTax: false,
      totalMinor: 5832,
    });
    expect(previewRefund(discounted, ['G1']).amountMinor).toBe(972);
  });

  it('gives the last tickets exactly what is left', () => {
    const fixed = order({
      lines: [{ ticketTypeId: 'ga', unitPriceMinor: 1000 }],
      tickets: [
        { code: 'G1', ticketTypeId: 'ga', status: 'void' },
        { code: 'G2', ticketTypeId: 'ga' },
        { code: 'G3', ticketTypeId: 'ga' },
      ],
      subtotalMinor: 3000,
      discountMinor: 1000,
      totalMinor: 2000,
      refundedMinor: 667,
    });
    expect(previewRefund(fixed, ['G2', 'G3'])).toEqual({
      amountMinor: 1333,
      ticketCount: 2,
      final: true,
    });
  });

  it('ignores void tickets and codes not on the order', () => {
    const used = order({
      tickets: order().tickets.map((t) => (t.code === 'G1' ? { ...t, status: 'void' } : t)),
    });
    expect(previewRefund(used, ['G1', 'NOPE', 'G2'])).toMatchObject({
      amountMinor: 1000,
      ticketCount: 1,
    });
  });
});
