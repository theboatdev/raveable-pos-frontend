'use server';

import { api } from '@/lib/api/server';
import type { ActionState } from '@/lib/api/errors';
import { parseMoney } from '@/lib/format';
import { attempt, integer, invalid, text } from './helpers';

const base = (eventId: string) => `/v1/events/${encodeURIComponent(eventId)}/gates`;

/** Adds a gate, or renames it when the form carries `gateId`. */
export async function saveGate(_prev: ActionState, form: FormData): Promise<ActionState> {
  const eventId = text(form, 'eventId');
  const gateId = text(form, 'gateId');
  const body = { name: text(form, 'name') };
  return gateId
    ? attempt(() => api(`${base(eventId)}/${gateId}`, { method: 'PATCH', body }), 'Gate renamed.')
    : attempt(() => api(base(eventId), { method: 'POST', body }), 'Gate added.');
}

export async function deleteGate(eventId: string, gateId: string): Promise<ActionState> {
  return attempt(() => api(`${base(eventId)}/${gateId}`, { method: 'DELETE' }), 'Gate deleted.');
}

/**
 * Sets up the gate's POS, or changes it (Owners only; the API checks): tickets allocated
 * per type (form fields `alloc:<ticketTypeId>`, in the event's ticket type order), bands,
 * opening cash, and the people attached.
 */
export async function setUpGatePos(
  eventId: string,
  gateId: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const openingFloatMinor = parseMoney(text(form, 'openingFloat'), text(form, 'currency'));
  if (openingFloatMinor === null) {
    return invalid({
      openingFloatMinor: 'Enter the cash the drawer opens with, for example 5000 or 0.',
    });
  }
  const allocations = [...form.keys()]
    .filter((key) => key.startsWith('alloc:'))
    .map((key) => ({ ticketTypeId: key.slice('alloc:'.length), quantity: integer(form, key) }));
  return attempt(
    () =>
      api(`${base(eventId)}/${encodeURIComponent(gateId)}/pos`, {
        method: 'PUT',
        body: {
          allocations,
          bandsIssued: integer(form, 'bandsIssued'),
          openingFloatMinor,
          cashierIds: form.getAll('cashierIds').map(String),
        },
      }),
    'POS saved. Attached people can sell at this gate now.',
  );
}
