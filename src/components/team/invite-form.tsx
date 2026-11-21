'use client';

import { useActionState, useState } from 'react';
import { FormField } from '@/components/form-field';
import { FormStatus } from '@/components/form-status';
import { SubmitButton } from '@/components/submit-button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { inviteMember } from '@/lib/actions/team';
import { initialActionState } from '@/lib/api/errors';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/lib/format';
import type { Role } from '@/lib/api/types';
import { PinFields } from './pin-dialog';

const ROLES: Role[] = ['event_manager', 'cashier', 'owner'];

/**
 * Owners invite by email; Clerk sends the invitation. An Owner or Event Manager is
 * invited with the PIN they will void and refund with (backend ADR-0013).
 */
export function InviteForm() {
  const [state, action] = useActionState(inviteMember, initialActionState);
  const [role, setRole] = useState<Role>('cashier');
  const manager = role === 'owner' || role === 'event_manager';

  return (
    <form action={action} className="flex flex-col gap-4" key={state.at}>
      <div className="grid gap-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        <FormField label="Email" htmlFor="invite-email" error={state.fieldErrors?.email}>
          <Input
            id="invite-email"
            name="email"
            type="email"
            required
            autoComplete="off"
            placeholder="name@example.com"
          />
        </FormField>
        <FormField label="Role" htmlFor="invite-role" error={state.fieldErrors?.role}>
          <NativeSelect
            id="invite-role"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
            className="w-full"
          >
            {ROLES.map((role) => (
              <NativeSelectOption key={role} value={role}>
                {ROLE_LABELS[role]} — {ROLE_DESCRIPTIONS[role]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </FormField>
        <SubmitButton>Send invitation</SubmitButton>
      </div>
      {manager ? (
        <div className="grid gap-4 sm:max-w-md sm:grid-cols-2">
          <PinFields idPrefix="invite" errors={state.fieldErrors} />
          <p className="text-sm text-muted-foreground sm:col-span-2">
            {role === 'owner' ? 'Owners' : 'Event Managers'} void and refund sales with this PIN.
            Tell them privately; it is theirs once they accept.
          </p>
        </div>
      ) : null}
      <FormStatus state={state} />
    </form>
  );
}
