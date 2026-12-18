'use client';

import { useActionState, useState } from 'react';
import { FormField } from '@/components/form-field';
import { FormStatus } from '@/components/form-status';
import { CalendarX2 } from 'lucide-react';
import { SubmitButton } from '@/components/submit-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { saveTicketType } from '@/lib/actions/ticket-types';
import { initialActionState, type ActionState } from '@/lib/api/errors';
import type { TicketType } from '@/lib/api/types';
import { minorToInput } from '@/lib/format';
import { utcToZonedWallTime } from '@/lib/zoned-time';

/** Add or edit a ticket type in a dialog. */
export function TicketTypeDialog({
  trigger,
  eventId,
  ticketType,
  currency,
  timezone,
  remaining,
}: {
  trigger: React.ReactNode;
  eventId: string;
  ticketType?: TicketType;
  currency: string;
  timezone: string;
  /** Tickets still free to allocate, for the quota hint. */
  remaining: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{ticketType ? `Edit ${ticketType.name}` : 'Add ticket type'}</DialogTitle>
          <DialogDescription>
            Prices are in {currency}. Times are in {timezone}.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <TicketTypeForm
            eventId={eventId}
            ticketType={ticketType}
            currency={currency}
            timezone={timezone}
            remaining={remaining}
            onSaved={() => setOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function TicketTypeForm({
  eventId,
  ticketType,
  currency,
  timezone,
  remaining,
  onSaved,
}: {
  eventId: string;
  ticketType?: TicketType;
  currency: string;
  timezone: string;
  remaining: number;
  onSaved: () => void;
}) {
  const [state, action] = useActionState(async (previous: ActionState, form: FormData) => {
    const result = await saveTicketType(previous, form);
    if (result.ok) onSaved();
    return result;
  }, initialActionState);
  const errors = state.fieldErrors ?? {};
  const wall = (iso: string | null) => (iso ? utcToZonedWallTime(iso, timezone) : undefined);
  const [salesStart, setSalesStart] = useState(wall(ticketType?.salesStartAt ?? null) ?? '');
  const [salesEnd, setSalesEnd] = useState(wall(ticketType?.salesEndAt ?? null) ?? '');
  const quotaHint = `${(remaining + (ticketType?.quota ?? 0)).toLocaleString()} tickets available within capacity.`;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="ticketTypeId" value={ticketType?.id ?? ''} />
      <input type="hidden" name="currency" value={currency} />
      <input type="hidden" name="timezone" value={timezone} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Name" htmlFor="tt-name" error={errors.name} className="sm:col-span-2">
          <Input id="tt-name" name="name" defaultValue={ticketType?.name} required maxLength={80} />
        </FormField>
        <FormField label={`Price (${currency})`} htmlFor="tt-price" error={errors.priceMinor}>
          <Input
            id="tt-price"
            name="price"
            inputMode="decimal"
            required
            defaultValue={ticketType ? minorToInput(ticketType.priceMinor, currency) : undefined}
            placeholder="2500.00"
          />
        </FormField>
        <FormField label="Quota" htmlFor="tt-quota" error={errors.quota} hint={quotaHint}>
          <Input
            id="tt-quota"
            name="quota"
            type="number"
            min={1}
            step={1}
            required
            defaultValue={ticketType?.quota}
          />
        </FormField>
        <FormField
          label="Sales start"
          htmlFor="tt-start"
          error={errors.salesStartAt}
          hint="Optional"
        >
          <Input
            id="tt-start"
            name="salesStartAt"
            type="datetime-local"
            value={salesStart}
            onChange={(event) => setSalesStart(event.target.value)}
          />
        </FormField>
        <FormField label="Sales end" htmlFor="tt-end" error={errors.salesEndAt} hint="Optional">
          <Input
            id="tt-end"
            name="salesEndAt"
            type="datetime-local"
            value={salesEnd}
            onChange={(event) => setSalesEnd(event.target.value)}
          />
        </FormField>
        {salesStart || salesEnd ? (
          <div className="sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              className="w-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive sm:w-auto"
              onClick={() => {
                setSalesStart('');
                setSalesEnd('');
              }}
            >
              <CalendarX2 />
              Clear sales dates
            </Button>
          </div>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">
        Where it sells is set with each gate’s POS on Gates &amp; POS: an Owner allocates its
        tickets to gates there.
      </p>
      <FormStatus state={state.ok ? { ok: false } : state} />
      <div>
        <SubmitButton>{ticketType ? 'Save ticket type' : 'Add ticket type'}</SubmitButton>
      </div>
    </form>
  );
}
