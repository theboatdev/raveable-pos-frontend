'use client';

import { X } from 'lucide-react';
import { ConfirmAction } from '@/components/confirm-action';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { revokeInvitation } from '@/lib/actions/team';
import type { Invitation } from '@/lib/api/types';
import { ROLE_LABELS } from '@/lib/format';

export function InvitationsTable({ invitations }: { invitations: Invitation[] }) {
  if (invitations.length === 0) {
    return <p className="text-sm text-muted-foreground">No pending invitations.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Email</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Sent</TableHead>
          <TableHead className="w-12" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {invitations.map((invitation) => (
          <TableRow key={invitation.id}>
            <TableCell className="font-medium">{invitation.email}</TableCell>
            <TableCell>{ROLE_LABELS[invitation.role]}</TableCell>
            <TableCell className="text-muted-foreground">
              {new Date(invitation.createdAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}
            </TableCell>
            <TableCell>
              <ConfirmAction
                trigger={
                  <Button variant="ghost" size="icon-sm" aria-label={`Revoke ${invitation.email}`}>
                    <X />
                  </Button>
                }
                title="Revoke this invitation?"
                description={`${invitation.email} will no longer be able to join with it.`}
                confirmLabel="Revoke"
                action={() => revokeInvitation(invitation.id)}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
