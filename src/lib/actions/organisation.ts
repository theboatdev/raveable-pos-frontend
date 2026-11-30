'use server';

import { api } from '@/lib/api/server';
import type { ActionState } from '@/lib/api/errors';
import { attempt, invalid, text } from './helpers';

export async function updateOrganisation(_prev: ActionState, form: FormData): Promise<ActionState> {
  const ratePercent = Number(text(form, 'taxRate'));
  if (text(form, 'taxRate') === '' || Number.isNaN(ratePercent)) {
    return invalid({ 'settings.tax.ratePercent': 'Enter a percentage' });
  }
  const contactEmail = text(form, 'contactEmail');
  const contactPhone = text(form, 'contactPhone');
  // All empty removes the account; partly filled is sent so the API names what is missing.
  const bankAccount = {
    bankName: text(form, 'bankName'),
    accountName: text(form, 'bankAccountName'),
    accountNumber: text(form, 'bankAccountNumber'),
    branch: text(form, 'bankBranch'),
  };
  const hasBankAccount = Object.values(bankAccount).some((value) => value !== '');

  return attempt(
    () =>
      api('/v1/organisation', {
        method: 'PATCH',
        body: {
          name: text(form, 'name'),
          settings: {
            currency: text(form, 'currency'),
            timezone: text(form, 'timezone'),
            tax: {
              name: text(form, 'taxName'),
              ratePercent,
              pricesIncludeTax: form.get('pricesIncludeTax') === 'on',
            },
            eventManagersCanSeeCrm: form.get('eventManagersCanSeeCrm') === 'on',
            contactEmail: contactEmail || null,
            contactPhone: contactPhone || null,
            phoneCountryCode: text(form, 'phoneCountryCode').replace(/^\+/, ''),
            bankAccount: hasBankAccount ? bankAccount : null,
          },
        },
      }),
    'Settings saved.',
  );
}
