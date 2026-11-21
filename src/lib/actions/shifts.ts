'use server';

import type { ActionState } from '@/lib/api/errors';
import { api } from '@/lib/api/server';
import { attempt } from './helpers';

/**
 * A manager enters a cashier's counted tray (backend ADR-0014), blind: the expected cash
 * comes back on the refreshed page. A drawer still open is ended now.
 */
export async function countShift(
  eventId: string,
  shiftId: string,
  countedCashMinor: number,
  note: string,
): Promise<ActionState> {
  return attempt(
    () =>
      api(`/v1/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}/count`, {
        method: 'POST',
        body: { countedCashMinor, note },
      }),
    'Tray counted.',
  );
}

/** A manager signs off a counted drawer's cash-up. */
export async function reviewShift(
  eventId: string,
  shiftId: string,
  note: string,
): Promise<ActionState> {
  return attempt(
    () =>
      api(
        `/v1/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}/review`,
        {
          method: 'POST',
          body: { note },
        },
      ),
    'Shift reviewed.',
  );
}
