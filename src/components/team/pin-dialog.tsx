'use client';

import { useState, useTransition } from 'react';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { ActionState } from '@/lib/api/errors';

const pinInput = {
  type: 'password',
  inputMode: 'numeric',
  autoComplete: 'new-password',
  pattern: '\\d{4,8}',
  maxLength: 8,
  required: true,
} as const;

/**
 * The PIN an Owner sets for an Owner or Event Manager (backend ADR-0013), typed twice.
 * Used in the invite form and the PIN dialog.
 */
export function PinFields({
  errors,
  idPrefix,
}: {
  errors?: Record<string, string>;
  idPrefix: string;
}) {
  return (
    <>
      <FormField
        label="Manager PIN"
        htmlFor={`${idPrefix}-pin`}
        error={errors?.pin}
        hint="4 to 8 digits; they type it to void or refund"
      >
        <Input id={`${idPrefix}-pin`} name="pin" {...pinInput} />
      </FormField>
      <FormField label="Repeat the PIN" htmlFor={`${idPrefix}-confirm`} error={errors?.confirm}>
        <Input id={`${idPrefix}-confirm`} name="confirm" {...pinInput} />
      </FormField>
    </>
  );
}

/**
 * Asks an Owner for a manager's PIN, then runs `save` with it. With `trigger`, it opens
 * from that button; otherwise `open` and `onOpenChange` control it.
 */
export function PinDialog({
  title,
  description,
  confirmLabel,
  save,
  trigger,
  open: controlledOpen,
  onOpenChange,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  save: (pin: string) => Promise<ActionState>;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlledOpen ?? ownOpen;
  const [state, setState] = useState<ActionState | null>(null);
  const [pending, startTransition] = useTransition();
  const setOpen = (next: boolean) => {
    if (!next) setState(null);
    setOwnOpen(next);
    onOpenChange?.(next);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (pending ? null : setOpen(next))}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          id="pin-dialog-form"
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const pin = String(form.get('pin') ?? '');
            if (pin !== String(form.get('confirm') ?? '')) {
              setState({ ok: false, fieldErrors: { confirm: 'Does not match' } });
              return;
            }
            startTransition(async () => {
              const result = await save(pin);
              if (result.ok) setOpen(false);
              else setState(result);
            });
          }}
        >
          <PinFields idPrefix="pin-dialog" errors={state?.fieldErrors} />
          {state?.message && !state.fieldErrors?.pin && !state.fieldErrors?.confirm ? (
            <p className="text-sm text-destructive" role="alert">
              {state.message}
            </p>
          ) : null}
        </form>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form="pin-dialog-form" disabled={pending}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
