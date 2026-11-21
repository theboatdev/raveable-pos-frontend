'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { changeEventStatus } from '@/lib/actions/events';

/** Last wizard step: put the Draft on sale, then open the event. */
export function PutOnSaleButton({ eventId, disabled }: { eventId: string; disabled: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <Button
        disabled={disabled || pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await changeEventStatus(eventId, 'on_sale');
            if (result.ok) router.push(`/events/${eventId}/overview`);
            else setError(result.message ?? 'Could not put the event on sale.');
          })
        }
      >
        Put on sale
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
