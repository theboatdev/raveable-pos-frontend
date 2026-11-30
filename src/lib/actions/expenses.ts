'use server';

import type { ActionState } from '@/lib/api/errors';
import { api } from '@/lib/api/server';
import { attempt } from './helpers';

/**
 * Voids an expense entered by mistake (EXPENSES.md), with the manager's own PIN. It stops
 * counting, so the drawer it came from expects that cash again.
 */
export async function voidExpense(
  eventId: string,
  expenseId: string,
  reason: string,
  pin: string,
): Promise<ActionState> {
  return attempt(
    () =>
      api(
        `/v1/events/${encodeURIComponent(eventId)}/expenses/${encodeURIComponent(expenseId)}/void`,
        { method: 'POST', body: { reason, pin } },
      ),
    'Expense voided.',
  );
}
