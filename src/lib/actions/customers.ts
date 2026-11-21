'use server';

import type { ActionState } from '@/lib/api/errors';
import { api } from '@/lib/api/server';
import { attempt, text } from './helpers';

/** Saves the profile form: contact details and tags. */
export async function updateCustomer(_prev: ActionState, form: FormData): Promise<ActionState> {
  const customerId = text(form, 'customerId');
  const tags = text(form, 'tags')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
  return attempt(
    () =>
      api(`/v1/customers/${encodeURIComponent(customerId)}`, {
        method: 'PATCH',
        body: {
          name: text(form, 'name') || null,
          phone: text(form, 'phone'),
          email: text(form, 'email'),
          tags,
        },
      }),
    'Customer saved.',
  );
}

/** Records the customer giving or withdrawing marketing consent. */
export async function setMarketingConsent(
  customerId: string,
  marketing: boolean,
): Promise<ActionState> {
  return attempt(
    () =>
      api(`/v1/customers/${encodeURIComponent(customerId)}`, {
        method: 'PATCH',
        body: { marketingConsent: marketing },
      }),
    marketing ? 'Consent recorded.' : 'Consent withdrawn.',
  );
}
