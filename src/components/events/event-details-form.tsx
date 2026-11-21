'use client';

import { useActionState } from 'react';
import { FormField } from '@/components/form-field';
import { FormStatus } from '@/components/form-status';
import { SubmitButton } from '@/components/submit-button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { saveEventDetails } from '@/lib/actions/events';
import { initialActionState } from '@/lib/api/errors';
import type { RaveEvent } from '@/lib/api/types';
import { utcToZonedWallTime } from '@/lib/zoned-time';

/**
 * Event details. Creates the event when `event` is absent (first wizard step),
 * otherwise saves changes. Times are in the organisation's timezone.
 */
export function EventDetailsForm({
  event,
  timezone,
  next,
  submitLabel,
  disabled = false,
}: {
  event?: RaveEvent;
  timezone: string;
  /** Wizard step to go to after saving. */
  next?: string;
  submitLabel: string;
  disabled?: boolean;
}) {
  const [state, action] = useActionState(saveEventDetails, initialActionState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="eventId" value={event?.id ?? ''} />
      <input type="hidden" name="timezone" value={timezone} />
      <input type="hidden" name="next" value={next ?? ''} />
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2">
        <FormField label="Event name" htmlFor="name" error={errors.name} className="sm:col-span-2">
          <Input id="name" name="name" defaultValue={event?.name} required maxLength={120} />
        </FormField>
        <FormField label="Venue" htmlFor="venue" error={errors.venue} className="sm:col-span-2">
          <Input id="venue" name="venue" defaultValue={event?.venue} maxLength={200} />
        </FormField>
        <FormField
          label="Starts"
          htmlFor="startsAt"
          error={errors.startsAt}
          hint={`In ${timezone}`}
        >
          <Input
            id="startsAt"
            name="startsAt"
            type="datetime-local"
            required
            defaultValue={event ? utcToZonedWallTime(event.startsAt, timezone) : undefined}
          />
        </FormField>
        <FormField label="Ends" htmlFor="endsAt" error={errors.endsAt} hint={`In ${timezone}`}>
          <Input
            id="endsAt"
            name="endsAt"
            type="datetime-local"
            required
            defaultValue={event ? utcToZonedWallTime(event.endsAt, timezone) : undefined}
          />
        </FormField>
        <FormField
          label="Capacity"
          htmlFor="capacity"
          error={errors.capacity}
          hint="Most tickets this event can sell. Ticket type quotas must fit within it."
        >
          <Input
            id="capacity"
            name="capacity"
            type="number"
            min={1}
            step={1}
            required
            defaultValue={event?.capacity}
          />
        </FormField>
        <FormField
          label="Description"
          htmlFor="description"
          error={errors.description}
          className="sm:col-span-2"
        >
          <Textarea
            id="description"
            name="description"
            defaultValue={event?.description}
            maxLength={2000}
            rows={3}
          />
        </FormField>
      </fieldset>
      <FormStatus state={state} />
      {disabled ? null : (
        <div>
          <SubmitButton>{submitLabel}</SubmitButton>
        </div>
      )}
    </form>
  );
}
