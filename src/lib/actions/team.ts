'use server';

import { api } from '@/lib/api/server';
import type { ActionState } from '@/lib/api/errors';
import { attempt, text } from './helpers';

const MANAGER_ROLES = new Set(['owner', 'event_manager']);

/** The PIN and its repeat match, or the form error to show. */
function pinMismatch(form: FormData): ActionState | null {
  return text(form, 'pin') === text(form, 'confirm')
    ? null
    : { ok: false, message: 'The PINs do not match.', fieldErrors: { confirm: 'Does not match' } };
}

/**
 * Owners and Event Managers are invited with the PIN they will void and refund with
 * (backend ADR-0013); it is theirs once they join.
 */
export async function inviteMember(_prev: ActionState, form: FormData): Promise<ActionState> {
  const email = text(form, 'email');
  const role = text(form, 'role');
  const manager = MANAGER_ROLES.has(role);
  if (manager) {
    const mismatch = pinMismatch(form);
    if (mismatch) return mismatch;
  }
  return attempt(
    () =>
      api('/v1/team/invitations', {
        method: 'POST',
        body: { email, role, ...(manager ? { pin: text(form, 'pin') } : {}) },
      }),
    `Invitation sent to ${email}.`,
  );
}

/** A new role; making someone an Owner or Event Manager takes their PIN, unless they have one. */
export async function changeRole(userId: string, role: string, pin?: string): Promise<ActionState> {
  return attempt(
    () =>
      api(`/v1/team/members/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        body: { role, ...(pin ? { pin } : {}) },
      }),
    'Role updated.',
  );
}

/** Sets or resets an Owner's or Event Manager's PIN. */
export async function setMemberPin(userId: string, pin: string): Promise<ActionState> {
  return attempt(
    () =>
      api(`/v1/team/members/${encodeURIComponent(userId)}/pos-pin`, {
        method: 'PUT',
        body: { pin },
      }),
    'PIN saved. Tell them privately.',
  );
}

export async function removeMemberPin(userId: string): Promise<ActionState> {
  return attempt(
    () => api(`/v1/team/members/${encodeURIComponent(userId)}/pos-pin`, { method: 'DELETE' }),
    'PIN removed.',
  );
}

export async function removeMember(userId: string): Promise<ActionState> {
  return attempt(
    () => api(`/v1/team/members/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
    'Member removed.',
  );
}

export async function revokeInvitation(invitationId: string): Promise<ActionState> {
  return attempt(
    () => api(`/v1/team/invitations/${encodeURIComponent(invitationId)}`, { method: 'DELETE' }),
    'Invitation revoked.',
  );
}
