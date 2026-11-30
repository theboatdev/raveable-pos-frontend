'use server';

import type { ActionState } from '@/lib/api/errors';
import { api } from '@/lib/api/server';
import { attempt } from './helpers';

const orderPath = (eventId: string, orderId: string) =>
  `/v1/events/${encodeURIComponent(eventId)}/orders/${encodeURIComponent(orderId)}`;

/** Owners and the event's Event Managers, with their PIN (backend ADR-0013): applied at once. */
export async function reverseOrder(
  eventId: string,
  orderId: string,
  type: 'void' | 'refund',
  reason: string,
  pin: string,
): Promise<ActionState> {
  return attempt(
    () =>
      api(`${orderPath(eventId, orderId)}/reversal`, {
        method: 'POST',
        body: { type, reason, pin },
      }),
    type === 'void' ? 'Order voided.' : 'Order refunded.',
  );
}

/** A request left waiting from before: approving it takes the manager's PIN. */
export async function decideReversal(
  eventId: string,
  orderId: string,
  approve: boolean,
  pin?: string,
): Promise<ActionState> {
  return attempt(
    () =>
      api(`${orderPath(eventId, orderId)}/reversal/${approve ? 'approve' : 'reject'}`, {
        method: 'POST',
        ...(approve ? { body: { pin } } : {}),
      }),
    approve ? 'Approved.' : 'Rejected.',
  );
}

/**
 * Refunds some of the order's tickets (PARTIAL_REFUNDS.md), with the manager's PIN:
 * applied at once. The tickets become void; the money goes back the way it was paid.
 */
export async function refundTickets(
  eventId: string,
  orderId: string,
  ticketCodes: string[],
  reason: string,
  pin: string,
): Promise<ActionState> {
  return attempt(
    () =>
      api(`${orderPath(eventId, orderId)}/refunds`, {
        method: 'POST',
        body: { ticketCodes, reason, pin },
      }),
    ticketCodes.length === 1 ? 'Ticket refunded.' : `${ticketCodes.length} tickets refunded.`,
  );
}
