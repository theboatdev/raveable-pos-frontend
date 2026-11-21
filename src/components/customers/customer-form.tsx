'use client';

import { useActionState, useState, useTransition } from 'react';
import { FormField } from '@/components/form-field';
import { FormStatus } from '@/components/form-status';
import { PhoneInput } from '@/components/phone-input';
import { SubmitButton } from '@/components/submit-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { setMarketingConsent, updateCustomer } from '@/lib/actions/customers';
import { initialActionState } from '@/lib/api/errors';
import type { Customer } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';

export function CustomerForm({
  customer,
  canEdit,
  phoneCountryCode,
}: {
  customer: Customer;
  canEdit: boolean;
  /** The organisation's calling code, the default for the phone's country. */
  phoneCountryCode: string;
}) {
  const [state, action] = useActionState(updateCustomer, initialActionState);
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="customerId" value={customer.id} />
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
        <FormField label="Name" htmlFor="c-name" error={errors.name} className="sm:col-span-2">
          <Input id="c-name" name="name" defaultValue={customer.name ?? ''} maxLength={120} />
        </FormField>
        <FormField
          label="Phone"
          htmlFor="c-phone"
          error={errors.phone}
          hint="With the country code. Customers are matched by phone across events."
        >
          <PhoneInput
            key={`${customer.id}:${customer.phone ?? ''}`}
            id="c-phone"
            name="phone"
            defaultValue={customer.phone}
            defaultDialCode={phoneCountryCode}
            disabled={!canEdit}
            invalid={Boolean(errors.phone)}
          />
        </FormField>
        <FormField label="Email" htmlFor="c-email" error={errors.email}>
          <Input id="c-email" name="email" type="email" defaultValue={customer.email ?? ''} />
        </FormField>
        <FormField
          label="Tags"
          htmlFor="c-tags"
          error={
            errors.tags ?? Object.entries(errors).find(([key]) => key.startsWith('tags.'))?.[1]
          }
          hint="Comma-separated, for example VIP, press. Up to 20."
          className="sm:col-span-2"
        >
          <Input id="c-tags" name="tags" defaultValue={customer.tags.join(', ')} />
        </FormField>
      </fieldset>
      <FormStatus state={state} />
      {canEdit ? (
        <div>
          <SubmitButton>Save customer</SubmitButton>
        </div>
      ) : null}
    </form>
  );
}

/**
 * Marketing consent: given at the POS or recorded here; withdrawn only here.
 * Nothing sends marketing yet (SMS and email are still undecided).
 */
export function ConsentPanel({
  customer,
  canEdit,
  timezone,
  names,
}: {
  customer: Customer;
  canEdit: boolean;
  timezone: string;
  names: Record<string, string>;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { consent } = customer;
  const by = consent.updatedBy ? (names[consent.updatedBy] ?? 'a former member') : null;

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>
        {consent.marketing ? 'Agreed to hear about future events' : 'No marketing consent'}
        {consent.updatedAt
          ? `, ${consent.source === 'pos' ? 'given at the POS' : 'recorded by an organiser'} on ${formatDateTime(consent.updatedAt, timezone)}${by ? ` by ${by}` : ''}.`
          : '.'}
      </p>
      {canEdit ? (
        <div>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                setError(null);
                const result = await setMarketingConsent(customer.id, !consent.marketing);
                if (!result.ok) setError(result.message ?? 'Could not save.');
              })
            }
          >
            {consent.marketing ? 'Withdraw consent' : 'Record consent'}
          </Button>
        </div>
      ) : null}
      {error ? <p className="text-destructive">{error}</p> : null}
    </div>
  );
}
