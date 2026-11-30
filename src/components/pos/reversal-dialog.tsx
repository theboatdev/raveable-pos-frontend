'use client';

import { cn } from 'cn';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PAYMENT_LABEL, formatMoney } from '@/lib/format';
import { previewRefund } from '@/lib/refunds';
import type { PosSale } from '@/lib/pos/types';
import { usePos } from './pos-provider';

const REASONS = [
  'Wrong ticket type',
  'Charged twice',
  'Customer changed their mind',
  'Entry refused',
];

const TYPES = {
  void: { label: 'Void', hint: 'The sale was a mistake; nothing was handed over.' },
  refund: { label: 'Refund', hint: 'Some or all tickets: the customer gets that money back.' },
} as const;

/**
 * Voiding or refunding a sale at the till (backend ADR-0013). Only offered when the
 * person signed in is an Owner or the event's Event Manager; they confirm with the PIN
 * an Owner set for them, and it applies at once. A request left waiting from before is
 * approved the same way.
 */
export function ReversalDialog({
  sale,
  onClose,
  onDone,
}: {
  sale: PosSale | null;
  onClose: () => void;
  /** Done, with what to tell the cashier. */
  onDone: (message: string) => void;
}) {
  return (
    <Dialog open={sale !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        {sale ? <ReversalForm sale={sale} onClose={onClose} onDone={onDone} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ReversalForm({
  sale,
  onClose,
  onDone,
}: {
  sale: PosSale;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { state, controller } = usePos();
  const session = state.session!;
  const approving = sale.reversal === 'pending';
  // A void is the whole order; once a ticket is refunded, only refunds remain.
  const canVoid = !sale.receipt.refundedMinor;
  const [type, setType] = useState<'void' | 'refund'>(
    sale.reversalType ?? (canVoid ? 'void' : 'refund'),
  );
  const valid = sale.receipt.tickets.filter((ticket) => (ticket.status ?? 'valid') === 'valid');
  const [picked, setPicked] = useState<Set<string>>(() => new Set(valid.map((t) => t.code)));
  const [reason, setReason] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const name = controller.cashier()?.name ?? 'You';
  const role = session.user.role === 'owner' ? 'Owner' : 'Event Manager';
  const money = (minor: number) => formatMoney(minor, sale.receipt.currency);
  // Ticket types by id when the API listed the sale, by name otherwise (same on both).
  const preview = previewRefund(
    {
      lines: sale.receipt.lines.map((line) => ({
        ticketTypeId: line.ticketTypeId ?? line.name,
        unitPriceMinor: line.unitPriceMinor,
      })),
      tickets: sale.receipt.tickets.map((ticket) => ({
        code: ticket.code,
        ticketTypeId: ticket.ticketTypeId ?? ticket.name,
        status: ticket.status,
      })),
      subtotalMinor: sale.receipt.subtotalMinor,
      discountMinor: sale.receipt.discount?.amountMinor ?? 0,
      taxMinor: sale.receipt.tax.amountMinor,
      pricesIncludeTax: sale.receipt.tax.inclusive,
      totalMinor: sale.receipt.totalMinor,
      refundedMinor: sale.receipt.refundedMinor ?? 0,
    },
    [...picked],
  );
  const partial = type === 'refund' && !approving;
  const amount = money(
    partial ? preview.amountMinor : sale.receipt.totalMinor - (sale.receipt.refundedMinor ?? 0),
  );
  const cash = sale.receipt.payment.method === 'cash';
  const toggle = (code: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  const handBack = (verb: string, handed: string) =>
    cash
      ? `${verb}. Give the customer ${handed} back from the drawer.`
      : sale.receipt.payment.method === 'card'
        ? `${verb}. Refund ${handed} on the card terminal.`
        : `${verb}. Send ${handed} back to the customer by bank transfer.`;

  const submit = () => {
    setError(null);
    if (!approving && reason.trim().length < 3)
      return setError('Give a reason (3 characters or more).');
    if (partial && picked.size === 0) return setError('Pick the tickets to refund.');
    startTransition(async () => {
      if (partial) {
        const refunded = await controller.refundTickets(sale, {
          ticketCodes: [...picked],
          reason: reason.trim(),
          pin,
        });
        if (!refunded.ok) {
          setError(
            refunded.code === 'WRONG_PIN' && refunded.attemptsLeft !== undefined
              ? `Wrong PIN. ${refunded.attemptsLeft} ${refunded.attemptsLeft === 1 ? 'try' : 'tries'} left before it locks.`
              : refunded.message,
          );
          if (refunded.code === 'WRONG_PIN') setPin('');
          return;
        }
        return onDone(handBack('Refunded', money(refunded.amountMinor)));
      }
      const result = await controller.reverse(sale, {
        type,
        // A request already waiting keeps its own reason; the API checks one is sent.
        reason: approving ? 'Approved at the till' : reason.trim(),
        pin,
      });
      if (!result.ok) {
        setError(
          result.code === 'WRONG_PIN' && result.attemptsLeft !== undefined
            ? `Wrong PIN. ${result.attemptsLeft} ${result.attemptsLeft === 1 ? 'try' : 'tries'} left before it locks.`
            : result.message,
        );
        if (result.code === 'WRONG_PIN') setPin('');
        return;
      }
      onDone(handBack(type === 'void' ? 'Voided' : 'Refunded', amount));
    });
  };

  const pinReady = /^\d{4,8}$/.test(pin);

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {approving
            ? `Approve the ${sale.reversalType === 'refund' ? 'refund' : 'void'} of #${sale.receipt.ref}`
            : `Void or refund #${sale.receipt.ref}`}
        </DialogTitle>
        <DialogDescription>
          {money(sale.receipt.totalMinor)} by{' '}
          {PAYMENT_LABEL[sale.receipt.payment.method].toLowerCase()} ·{' '}
          {sale.receipt.lines.map((line) => `${line.quantity} × ${line.name}`).join(', ')}
          {sale.receipt.refundedMinor
            ? ` · ${money(sale.receipt.refundedMinor)} already refunded`
            : ''}
          . Voided or refunded tickets stop working and their bands go back to the gate’s count.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4">
        {approving ? null : (
          <>
            <div
              className={cn('grid gap-2', canVoid ? 'grid-cols-2' : 'grid-cols-1')}
              role="radiogroup"
              aria-label="Void or refund"
            >
              {(canVoid ? (['void', 'refund'] as const) : (['refund'] as const)).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={type === value}
                  onClick={() => setType(value)}
                  className={cn(
                    'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors',
                    type === value
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'hover:bg-muted/60',
                  )}
                >
                  <span className="font-semibold">{TYPES[value].label}</span>
                  <span className="text-xs text-muted-foreground">{TYPES[value].hint}</span>
                </button>
              ))}
            </div>
            {partial ? (
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium">Tickets to refund</span>
                <div className="grid grid-cols-2 gap-2">
                  {valid.map((ticket) => (
                    <button
                      key={ticket.code}
                      type="button"
                      role="checkbox"
                      aria-checked={picked.has(ticket.code)}
                      onClick={() => toggle(ticket.code)}
                      className={cn(
                        'flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors',
                        picked.has(ticket.code)
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'hover:bg-muted/60',
                      )}
                    >
                      <span className="font-mono text-sm">{ticket.code}</span>
                      <span className="text-xs text-muted-foreground">{ticket.name}</span>
                    </button>
                  ))}
                </div>
                <p className="rounded-lg bg-muted px-3 py-2 text-sm">
                  {preview.ticketCount === 0
                    ? 'Pick at least one ticket.'
                    : `${preview.ticketCount} of ${valid.length} ${valid.length === 1 ? 'ticket' : 'tickets'}: hand back ${amount}${preview.final ? '. The whole sale becomes refunded.' : '.'}`}
                </p>
              </div>
            ) : null}
            <div className="flex flex-col gap-2">
              <Label htmlFor="reversal-reason">Reason</Label>
              <div className="flex flex-wrap gap-2">
                {REASONS.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    variant={reason === preset ? 'default' : 'outline'}
                    className="rounded-full"
                    onClick={() => setReason(preset)}
                  >
                    {preset}
                  </Button>
                ))}
              </div>
              <Textarea
                id="reversal-reason"
                rows={2}
                maxLength={300}
                placeholder="Or write what happened"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
          </>
        )}

        <div className="flex flex-col gap-1.5 rounded-xl border p-4">
          <Label htmlFor="reversal-pin">Your PIN</Label>
          <p className="text-sm text-muted-foreground">
            Signed in as {name} ({role}).
          </p>
          <Input
            id="reversal-pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus={approving}
            maxLength={8}
            className="h-12 text-center text-2xl tracking-[0.5em] md:text-2xl"
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && pinReady && !pending) submit();
            }}
          />
        </div>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <DialogFooter className="flex-col gap-2 sm:flex-col">
        <Button
          size="lg"
          className="h-12"
          disabled={pending || !pinReady || (partial && picked.size === 0)}
          onClick={submit}
        >
          {approving ? 'Approve' : `${TYPES[type].label} ${amount}`}
        </Button>
        <Button variant="outline" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
      </DialogFooter>
    </>
  );
}
