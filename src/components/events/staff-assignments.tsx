'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { saveStaff } from '@/lib/actions/events';
import type { Member } from '@/lib/api/types';

/**
 * Who runs this event: its Event Managers. Owners can access every event without being
 * assigned. (Cashiers are attached to each gate's POS on Gates & POS, by an Owner.)
 */
export function StaffAssignments({
  eventId,
  managerIds,
  members,
  canEdit,
}: {
  eventId: string;
  managerIds: string[];
  members: Member[];
  canEdit: boolean;
}) {
  const managers = members.filter((member) => member.role === 'event_manager');
  const [selectedManagers, setSelectedManagers] = useState(new Set(managerIds));
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const toggle = (set: Set<string>, id: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(id);
    else next.delete(id);
    return next;
  };

  const save = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await saveStaff(eventId, {
        managerIds: [...selectedManagers],
      });
      setMessage({
        ok: result.ok,
        text: result.message ?? (result.ok ? 'Saved.' : 'Could not save.'),
      });
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <fieldset disabled={!canEdit || pending} className="flex flex-col gap-2">
        <legend className="mb-2 font-medium">Event Managers</legend>
        {managers.length === 0 ? (
          <p className="text-sm text-muted-foreground">No Event Managers in the team yet.</p>
        ) : (
          managers.map((member) => (
            <div key={member.userId} className="flex items-center gap-2">
              <Checkbox
                id={`manager-${member.userId}`}
                checked={selectedManagers.has(member.userId)}
                onCheckedChange={(checked) =>
                  setSelectedManagers((set) => toggle(set, member.userId, checked === true))
                }
              />
              <Label htmlFor={`manager-${member.userId}`}>
                {member.name} <span className="text-muted-foreground">{member.email}</span>
              </Label>
            </div>
          ))
        )}
      </fieldset>

      <p className="text-sm text-muted-foreground">
        Who sells at each gate is set with the gate’s POS on Gates &amp; POS, by an Owner.
      </p>

      {canEdit ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={save} disabled={pending}>
            Save assignments
          </Button>
          {message ? (
            <span
              className={`text-sm ${message.ok ? 'text-muted-foreground' : 'text-destructive'}`}
            >
              {message.text}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
