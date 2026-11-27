/**
 * What a partial refund hands back, previewed before the manager confirms. Mirrors the
 * API's backend src/domain/refunds.js with the same expressions; the API's figure is
 * the one recorded. Keep the two in step. See PARTIAL_REFUNDS.md in the folder that
 * holds the three apps.
 *
 * The refunded tickets' price, less their share of the order discount, plus their share
 * of tax when it was added on top; each share in proportion to the order subtotal. The
 * refund of the last valid ticket takes exactly what is left.
 */
export interface RefundPreviewOrder {
  lines: { ticketTypeId: string; unitPriceMinor: number }[];
  tickets: { code: string; ticketTypeId: string; status?: string }[];
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  pricesIncludeTax: boolean;
  totalMinor: number;
  refundedMinor: number;
}

export function previewRefund(order: RefundPreviewOrder, ticketCodes: string[]) {
  const picked = new Set(ticketCodes);
  const valid = order.tickets.filter((ticket) => (ticket.status ?? 'valid') === 'valid');
  const chosen = valid.filter((ticket) => picked.has(ticket.code));
  const left = order.totalMinor - order.refundedMinor;
  const final = chosen.length > 0 && chosen.length === valid.length;
  if (final) return { amountMinor: left, ticketCount: chosen.length, final };

  const price = new Map(order.lines.map((line) => [line.ticketTypeId, line.unitPriceMinor]));
  const subtotalMinor = chosen.reduce((sum, t) => sum + (price.get(t.ticketTypeId) ?? 0), 0);
  const share = (amount: number) =>
    order.subtotalMinor > 0 ? Math.round((amount * subtotalMinor) / order.subtotalMinor) : 0;
  const netMinor = subtotalMinor - share(order.discountMinor);
  const amountMinor = order.pricesIncludeTax ? netMinor : netMinor + share(order.taxMinor);
  return { amountMinor: Math.min(amountMinor, left), ticketCount: chosen.length, final };
}
