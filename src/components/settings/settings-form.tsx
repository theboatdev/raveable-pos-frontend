'use client';

import { useActionState } from 'react';
import { FormField } from '@/components/form-field';
import { FormStatus } from '@/components/form-status';
import { SubmitButton } from '@/components/submit-button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { updateOrganisation } from '@/lib/actions/organisation';
import { initialActionState } from '@/lib/api/errors';
import type { Organisation } from '@/lib/api/types';
import { CURRENCIES } from '@/lib/settings';

export function SettingsForm({
  organisation,
  timezones,
  canEdit,
}: {
  organisation: Organisation;
  timezones: string[];
  canEdit: boolean;
}) {
  const [state, action] = useActionState(updateOrganisation, initialActionState);
  const errors = state.fieldErrors ?? {};
  const { settings } = organisation;

  return (
    <form action={action} className="flex flex-col gap-6">
      <fieldset disabled={!canEdit} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Organisation profile</CardTitle>
            <CardDescription>
              Shown to your team. Contact details appear on receipts later.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" htmlFor="name" error={errors.name} className="sm:col-span-2">
              <Input
                id="name"
                name="name"
                defaultValue={organisation.name}
                required
                maxLength={100}
              />
            </FormField>
            <FormField
              label="Contact email"
              htmlFor="contactEmail"
              error={errors['settings.contactEmail']}
            >
              <Input
                id="contactEmail"
                name="contactEmail"
                type="email"
                defaultValue={settings.contactEmail ?? ''}
              />
            </FormField>
            <FormField
              label="Contact phone"
              htmlFor="contactPhone"
              error={errors['settings.contactPhone']}
            >
              <Input
                id="contactPhone"
                name="contactPhone"
                type="tel"
                defaultValue={settings.contactPhone ?? ''}
              />
            </FormField>
            <FormField
              label="Phone country code"
              htmlFor="phoneCountryCode"
              error={errors['settings.phoneCountryCode']}
              hint="Used for customer numbers typed without one at the POS, for example 94."
            >
              <Input
                id="phoneCountryCode"
                name="phoneCountryCode"
                inputMode="numeric"
                required
                maxLength={4}
                defaultValue={settings.phoneCountryCode}
              />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Money and time</CardTitle>
            <CardDescription>
              Event times are entered and shown in this timezone. The currency cannot change once
              ticket types have prices.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField label="Currency" htmlFor="currency" error={errors['settings.currency']}>
              <NativeSelect
                id="currency"
                name="currency"
                defaultValue={settings.currency}
                className="w-full"
              >
                {CURRENCIES.map((currency) => (
                  <NativeSelectOption key={currency} value={currency}>
                    {currency}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Timezone" htmlFor="timezone" error={errors['settings.timezone']}>
              <NativeSelect
                id="timezone"
                name="timezone"
                defaultValue={settings.timezone}
                className="w-full"
              >
                {timezones.map((zone) => (
                  <NativeSelectOption key={zone} value={zone}>
                    {zone}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Tax name" htmlFor="taxName" error={errors['settings.tax.name']}>
              <Input
                id="taxName"
                name="taxName"
                defaultValue={settings.tax.name}
                required
                maxLength={40}
              />
            </FormField>
            <FormField
              label="Tax rate (%)"
              htmlFor="taxRate"
              error={errors['settings.tax.ratePercent']}
              hint="Applied to every sale at the POS."
            >
              <Input
                id="taxRate"
                name="taxRate"
                type="number"
                min={0}
                max={100}
                step="0.01"
                defaultValue={settings.tax.ratePercent}
                required
              />
            </FormField>
            <div className="flex items-center gap-2 sm:col-span-2">
              <Checkbox
                id="pricesIncludeTax"
                name="pricesIncludeTax"
                defaultChecked={settings.tax.pricesIncludeTax}
              />
              <Label htmlFor="pricesIncludeTax">Ticket prices include tax</Label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bank transfers</CardTitle>
            <CardDescription>
              Shown on the POS when a customer pays by bank transfer, so they know where to send it.
              Leave all fields empty to hide them.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Bank"
              htmlFor="bankName"
              error={errors['settings.bankAccount.bankName']}
            >
              <Input
                id="bankName"
                name="bankName"
                maxLength={80}
                defaultValue={settings.bankAccount?.bankName ?? ''}
              />
            </FormField>
            <FormField
              label="Branch (optional)"
              htmlFor="bankBranch"
              error={errors['settings.bankAccount.branch']}
            >
              <Input
                id="bankBranch"
                name="bankBranch"
                maxLength={80}
                defaultValue={settings.bankAccount?.branch ?? ''}
              />
            </FormField>
            <FormField
              label="Account name"
              htmlFor="bankAccountName"
              error={errors['settings.bankAccount.accountName']}
            >
              <Input
                id="bankAccountName"
                name="bankAccountName"
                maxLength={120}
                defaultValue={settings.bankAccount?.accountName ?? ''}
              />
            </FormField>
            <FormField
              label="Account number"
              htmlFor="bankAccountNumber"
              error={errors['settings.bankAccount.accountNumber']}
            >
              <Input
                id="bankAccountNumber"
                name="bankAccountNumber"
                maxLength={40}
                defaultValue={settings.bankAccount?.accountNumber ?? ''}
              />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Access</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-start gap-2">
              <Checkbox
                id="eventManagersCanSeeCrm"
                name="eventManagersCanSeeCrm"
                defaultChecked={settings.eventManagersCanSeeCrm}
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor="eventManagersCanSeeCrm">Event Managers can see customers</Label>
                <p className="text-sm text-muted-foreground">
                  Lets Event Managers open the customer database and export it. Owners always can.
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              SMS settings will appear here once SMS sending is set up.
            </p>
          </CardContent>
        </Card>
      </fieldset>

      {canEdit ? (
        <div className="flex flex-col gap-4">
          <FormStatus state={state} />
          <div>
            <SubmitButton>Save settings</SubmitButton>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Only Owners can change settings.</p>
      )}
    </form>
  );
}
