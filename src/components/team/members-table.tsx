'use client';

import { KeyRound, Trash2 } from 'lucide-react';
import { useState, useTransition } from 'react';
import { ConfirmAction } from '@/components/confirm-action';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { changeRole, removeMember, removeMemberPin, setMemberPin } from '@/lib/actions/team';
import type { Member, Role } from '@/lib/api/types';
import { ROLE_LABELS } from '@/lib/format';
import { PinDialog } from './pin-dialog';

const ROLES: Role[] = ['owner', 'event_manager', 'cashier'];

/** The roles that void and refund, with a PIN an Owner sets (backend ADR-0013). */
const isManagerRole = (role: Role) => role === 'owner' || role === 'event_manager';

export function MembersTable({ members, canManage }: { members: Member[]; canManage: boolean }) {
  return (
    <Table>
      <TableHeader className="max-md:hidden">
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Void &amp; refund PIN</TableHead>
          {canManage ? <TableHead className="w-12" /> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((member) => (
          // Keyed by role too, so a saved change resets the row's local state.
          <MemberRow
            key={`${member.userId}:${member.role}`}
            member={member}
            canManage={canManage}
          />
        ))}
      </TableBody>
    </Table>
  );
}

function MemberRow({ member, canManage }: { member: Member; canManage: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<Role>(member.role);
  // A role change that needs a PIN first: making someone an Owner or Event Manager.
  const [needsPin, setNeedsPin] = useState<Role | null>(null);
  const editable = canManage && !member.isYou;

  return (
    <TableRow className="max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:gap-y-2 max-md:py-3 max-md:[&>td]:p-0 max-md:[&>td]:whitespace-normal">
      <TableCell className="font-medium max-md:order-1 max-md:min-w-0 max-md:flex-1">
        <span className="flex items-center gap-2">
          {member.name}
          {member.isYou ? <Badge variant="secondary">You</Badge> : null}
        </span>
      </TableCell>
      <TableCell className="text-muted-foreground max-md:order-3 max-md:-mt-2 max-md:w-full max-md:truncate max-md:text-xs">
        {member.email}
      </TableCell>
      <TableCell className="max-md:order-4">
        {editable ? (
          <div className="flex flex-col gap-1">
            <NativeSelect
              size="sm"
              aria-label={`Role for ${member.name}`}
              value={role}
              disabled={pending}
              onChange={(event) => {
                const next = event.target.value as Role;
                setRole(next);
                setError(null);
                if (isManagerRole(next) && !member.posPin?.set) {
                  setNeedsPin(next);
                  return;
                }
                startTransition(async () => {
                  const result = await changeRole(member.userId, next);
                  if (!result.ok) {
                    setRole(member.role);
                    setError(result.message ?? 'Could not change the role.');
                  }
                });
              }}
            >
              {ROLES.map((option) => (
                <NativeSelectOption key={option} value={option}>
                  {ROLE_LABELS[option]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {error ? <span className="text-sm text-destructive">{error}</span> : null}
            <PinDialog
              open={needsPin !== null}
              onOpenChange={(open) => {
                if (!open) {
                  setNeedsPin(null);
                  setRole(member.role);
                }
              }}
              title={`Make ${member.name} ${needsPin === 'owner' ? 'an Owner' : 'an Event Manager'}`}
              description="Managers void and refund sales with a PIN, at the gate tills and on the Orders page. Set theirs now and tell them privately."
              confirmLabel="Change role"
              save={(pin) => changeRole(member.userId, needsPin!, pin)}
            />
          </div>
        ) : (
          ROLE_LABELS[member.role]
        )}
      </TableCell>
      <TableCell className="max-md:order-5">
        {member.posPin === null ? (
          <span className="text-muted-foreground">Not needed</span>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {member.posPin.set ? (
              <Badge variant="secondary">Set</Badge>
            ) : (
              <Badge variant="destructive">Not set</Badge>
            )}
            {canManage ? (
              <>
                <PinDialog
                  trigger={
                    <Button variant="outline" size="sm">
                      <KeyRound />
                      {member.posPin.set ? 'Change' : 'Set PIN'}
                    </Button>
                  }
                  title={`${member.posPin.set ? 'Change' : 'Set'} ${member.isYou ? 'your' : `${member.name}’s`} PIN`}
                  description={`${member.isYou ? 'You' : 'They'} type it to void or refund a sale. Five wrong tries lock it for 15 minutes.`}
                  confirmLabel="Save PIN"
                  save={(pin) => setMemberPin(member.userId, pin)}
                />
                {member.posPin.set ? (
                  <ConfirmAction
                    trigger={
                      <Button variant="ghost" size="sm">
                        Remove
                      </Button>
                    }
                    title={`Remove ${member.isYou ? 'your' : `${member.name}’s`} PIN?`}
                    description="Without a PIN they cannot void or refund until an Owner sets a new one."
                    confirmLabel="Remove PIN"
                    action={() => removeMemberPin(member.userId)}
                  />
                ) : null}
              </>
            ) : null}
          </div>
        )}
      </TableCell>
      {canManage ? (
        <TableCell className="max-md:order-2">
          {editable ? (
            <ConfirmAction
              trigger={
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${member.name}`}>
                  <Trash2 />
                </Button>
              }
              title={`Remove ${member.name}?`}
              description="They lose access to this organisation and are unassigned from every event and gate."
              confirmLabel="Remove"
              action={() => removeMember(member.userId)}
            />
          ) : null}
        </TableCell>
      ) : null}
    </TableRow>
  );
}
