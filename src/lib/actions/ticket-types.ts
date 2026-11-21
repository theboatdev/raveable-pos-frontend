'use server';

import { api } from '@/lib/api/server';
import type { ActionState } from '@/lib/api/errors';
import { parseMoney } from '@/lib/format';
import { zonedWallTimeToUtc } from '@/lib/zoned-time';
import { attempt, integer, invalid, text } from './helpers';

const base = (eventId: string) => `/v1/events/${encodeURIComponent(eventId)}/ticket-types`;

/** Creates a ticket type, or updates it when the form carries `ticketTypeId`. */
export async function saveTicketType(_prev: ActionState, form: FormData): Promise<ActionState> {
  const eventId = text(form, 'eventId');
  const ticketTypeId = text(form, 'ticketTypeId');
  const timezone = text(form, 'timezone');
  const fieldErrors: Record<string, string> = {};

  const priceMinor = parseMoney(text(form, 'price'), text(form, 'currency'));
  if (priceMinor === null) fieldErrors.priceMinor = 'Enter a price, for example 2500 or 2500.50';

  const window = (name: 'salesStartAt' | 'salesEndAt') => {
    const wall = text(form, name);
    if (!wall) return null;
    const utc = zonedWallTimeToUtc(wall, timezone);
    if (!utc) fieldErrors[name] = 'Choose a date and time';
    return utc;
  };
  const salesStartAt = window('salesStartAt');
  const salesEndAt = window('salesEndAt');
  if (Object.keys(fieldErrors).length > 0) return invalid(fieldErrors);

  const body = {
    name: text(form, 'name'),
    priceMinor,
    quota: integer(form, 'quota'),
    salesStartAt,
    salesEndAt,
  };
  return ticketTypeId
    ? attempt(
        () => api(`${base(eventId)}/${ticketTypeId}`, { method: 'PATCH', body }),
        'Ticket type saved.',
      )
    : attempt(() => api(base(eventId), { method: 'POST', body }), 'Ticket type added.');
}

export async function deleteTicketType(
  eventId: string,
  ticketTypeId: string,
): Promise<ActionState> {
  return attempt(
    () => api(`${base(eventId)}/${ticketTypeId}`, { method: 'DELETE' }),
    'Ticket type deleted.',
  );
}
