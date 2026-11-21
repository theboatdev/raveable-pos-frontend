'use client';

import { useState, useTransition } from 'react';
import { ConfirmAction } from '@/components/confirm-action';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { changeEventStatus } from '@/lib/actions/events';
import type { EventStatus } from '@/lib/api/types';

/** Mirrors the API's allowed transitions (backend src/routes/events.js). */
const TRANSITIONS: Record<EventStatus, { to: EventStatus; label: string; confirm?: string }[]> = {
  draft: [{ to: 'on_sale', label: 'Put on sale' }],
  on_sale: [
    { to: 'live', label: 'Mark as live' },
    { to: 'draft', label: 'Back to draft' },
    {
      to: 'closed',
      label: 'Close event',
      confirm: 'A closed event can no longer be changed or reopened.',
    },
  ],
  live: [
    {
      to: 'closed',
      label: 'Close event',
      confirm: 'A closed event can no longer be changed or reopened.',
    },
  ],
  closed: [],
};

const HELP: Record<EventStatus, string> = {
  draft: 'Not visible at the gate. Put it on sale once it has a ticket type and a gate.',
  on_sale: 'Ready to sell. Mark it live when doors open.',
  live: 'Doors are open. Close it when the event is over.',
  closed: 'Finished. Closed events are read-only.',
};

export function EventStatusCard({
  eventId,
  status,
  canEdit,
}: {
  eventId: string;
  status: EventStatus;
  canEdit: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const move = (to: EventStatus) => {
    setError(null);
    startTransition(async () => {
      const result = await changeEventStatus(eventId, to);
      if (!result.ok) setError(result.message ?? 'Could not change the status.');
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Status <StatusBadge status={status} />
        </CardTitle>
        <CardDescription>{HELP[status]}</CardDescription>
      </CardHeader>
      {canEdit && TRANSITIONS[status].length > 0 ? (
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {TRANSITIONS[status].map((transition) =>
              transition.confirm ? (
                <ConfirmAction
                  key={transition.to}
                  trigger={
                    <Button variant="outline" disabled={pending}>
                      {transition.label}
                    </Button>
                  }
                  title={`${transition.label}?`}
                  description={transition.confirm}
                  confirmLabel={transition.label}
                  action={() => changeEventStatus(eventId, transition.to)}
                />
              ) : (
                <Button
                  key={transition.to}
                  variant={transition.to === 'draft' ? 'outline' : 'default'}
                  disabled={pending}
                  onClick={() => move(transition.to)}
                >
                  {transition.label}
                </Button>
              ),
            )}
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </CardContent>
      ) : null}
    </Card>
  );
}
