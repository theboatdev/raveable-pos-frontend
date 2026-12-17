'use client';

import { CloudOff, TriangleAlert } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { decideReversal, refundTickets, reverseOrder } from '@/lib/actions/orders';
import type { Order } from '@/lib/api/types';
import { PAYMENT_LABEL, formatDateTime, formatMoney } from '@/lib/format';
import { previewRefund } from '@/lib/refunds';

const STATUS_LABEL = { completed: 'Completed', voided: 'Voided', refunded: 'Refunded' } as const;

function OrderBadges({ order }: { order: Order }) {
  return (
    <span className="flex flex-wrap gap-1">
      <Badge variant={order.status === 'completed' ? 'outline' : 'secondary'}>
        {STATUS_LABEL[order.status]}
      </Badge>
      {order.status === 'completed' && order.refundedMinor > 0 ? (
        <Badge variant="secondary">Partly refunded</Badge>
      ) : null}
      {order.reversal?.status === 'pending' ? (
        <Badge variant="destructive">
          {order.reversal.type === 'void' ? 'Void' : 'Refund'} requested
        </Badge>
      ) : null}
      {order.recordedOffline ? (
        <Badge variant="outline" className="gap-1">
          <CloudOff className="size-3" />
          Offline
        </Badge>
      ) : null}
      {order.oversold ? (
        <Badge variant="destructive" className="gap-1">
          <TriangleAlert className="size-3" />
          Oversold
        </Badge>
      ) : null}
    </span>
  );
}

export function OrdersTable({
  orders,
  names,
  timezone,
}: {
  orders: Order[];
  names: Record<string, string>;
  timezone: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = orders.find((order) => order.id === openId) ?? null;

  if (orders.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No orders here yet.
      </p>
    );
  }
  return (
    <>
      {/* Phones and tablets: one card per order with what matters at a glance; tap for the rest. */}
      <ul className="flex flex-col gap-2 lg:hidden">
        {orders.map((order) => (
          <li key={order.id}>
            <button
              type="button"
              onClick={() => setOpenId(order.id)}
              className="flex w-full flex-col gap-1.5 rounded-xl border bg-card p-3 text-left transition-colors hover:bg-muted/50"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-mono text-sm font-medium">#{order.ref}</span>
                <span className="text-right font-semibold tabular-nums">
                  {formatMoney(order.totalMinor - order.refundedMinor, order.currency)}
                </span>
              </span>
              <span className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
                <span>{formatDateTime(order.soldAt, timezone)}</span>
                <span>
                  {order.tickets.length - order.refundedTickets}{' '}
                  {order.tickets.length - order.refundedTickets === 1 ? 'ticket' : 'tickets'} ·{' '}
                  {PAYMENT_LABEL[order.payment.method]}
                </span>
              </span>
              <span className="truncate text-sm">
                {order.customer?.name ?? order.customer?.phone ?? 'Walk-in'}
                <span className="text-muted-foreground">
                  {' '}
                  · {order.gateName} · {names[order.soldBy] ?? 'Former member'}
                </span>
              </span>
              <OrderBadges order={order} />
            </button>
          </li>
        ))}
      </ul>
      <Table className="hidden lg:table">
        <TableHeader>
          <TableRow>
            <TableHead>Order</TableHead>
            <TableHead>Sold</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Gate</TableHead>
            <TableHead>Cashier</TableHead>
            <TableHead className="text-right">Tickets</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Payment</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow key={order.id} className="cursor-pointer" onClick={() => setOpenId(order.id)}>
              <TableCell className="font-mono">
                <button
                  type="button"
                  className="hover:underline"
                  onClick={() => setOpenId(order.id)}
                >
                  #{order.ref}
                </button>
              </TableCell>
              <TableCell className="text-sm">{formatDateTime(order.soldAt, timezone)}</TableCell>
              <TableCell className="text-sm">
                {order.customer?.name ?? order.customer?.phone ?? (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="text-sm">{order.gateName}</TableCell>
              <TableCell className="text-sm">{names[order.soldBy] ?? 'Former member'}</TableCell>
              <TableCell className="text-right tabular-nums">
                {order.tickets.length - order.refundedTickets}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoney(order.totalMinor - order.refundedMinor, order.currency)}
                {order.refundedMinor > 0 ? (
                  <span className="block text-xs text-muted-foreground">
                    of {formatMoney(order.totalMinor, order.currency)}
                  </span>
                ) : null}
              </TableCell>
              <TableCell className="text-sm">{PAYMENT_LABEL[order.payment.method]}</TableCell>
              <TableCell>
                <OrderBadges order={order} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <OrderDialog order={open} names={names} timezone={timezone} onClose={() => setOpenId(null)} />
    </>
  );
}

function OrderDialog({
  order,
  names,
  timezone,
  onClose,
}: {
  order: Order | null;
  names: Record<string, string>;
  timezone: string;
  onClose: () => void;
}) {
  const [reversing, setReversing] = useState(false);
  const [approvePin, setApprovePin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const money = (minor: number) => formatMoney(minor, order?.currency ?? 'LKR');
  const run = (action: () => ReturnType<typeof decideReversal>) =>
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (result.ok) {
        setReversing(false);
        onClose();
      } else setError(result.message ?? 'Something went wrong.');
    });

  return (
    <Dialog
      open={order !== null}
      onOpenChange={(next) => {
        if (!next) {
          setReversing(false);
          setApprovePin('');
          setError(null);
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        {order ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 font-mono">#{order.ref}</DialogTitle>
              <DialogDescription>
                {formatDateTime(order.soldAt, timezone)} at {order.gateName}, by{' '}
                {names[order.soldBy] ?? 'a former member'}
                {order.recordedOffline
                  ? `; synced ${formatDateTime(order.receivedAt, timezone)}`
                  : ''}
                .
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3 text-sm">
              <OrderBadges order={order} />
              {order.oversold ? (
                <p className="text-destructive">
                  Sold offline after the quota ran out. Check the ticket type’s sold count.
                </p>
              ) : null}
              {order.outOfDate ? (
                <p className="text-muted-foreground">
                  Sold offline at prices, discounts or tax that had since changed.
                </p>
              ) : null}
              <ul className="flex flex-col gap-1">
                {order.lines.map((line) => (
                  <li key={line.ticketTypeId} className="flex justify-between">
                    <span>
                      {line.quantity} × {line.name}
                    </span>
                    <span className="tabular-nums">{money(line.totalMinor)}</span>
                  </li>
                ))}
              </ul>
              <dl className="flex flex-col gap-1 border-t pt-2">
                {order.discount ? (
                  <div className="flex justify-between">
                    <dt>Discount: {order.discount.name}</dt>
                    <dd className="tabular-nums">−{money(order.discount.amountMinor)}</dd>
                  </div>
                ) : null}
                {order.tax.amountMinor > 0 ? (
                  <div className="flex justify-between text-muted-foreground">
                    <dt>
                      {order.tax.name} {order.tax.ratePercent}%
                      {order.tax.pricesIncludeTax ? ' (included)' : ''}
                    </dt>
                    <dd className="tabular-nums">{money(order.tax.amountMinor)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between font-semibold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{money(order.totalMinor)}</dd>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <dt>Payment</dt>
                  <dd>
                    {order.payment.method === 'cash'
                      ? `Cash ${money(order.payment.tenderedMinor)}, change ${money(order.payment.changeMinor)}`
                      : `${PAYMENT_LABEL[order.payment.method]}${order.payment.reference ? ` · ${order.payment.reference}` : ''}`}
                  </dd>
                </div>
              </dl>
              {order.customer ? (
                <p className="border-t pt-2">
                  Customer:{' '}
                  {[order.customer.name, order.customer.phone, order.customer.email]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-1 border-t pt-2">
                {order.tickets.map((ticket) => (
                  <span
                    key={ticket.code}
                    className={`rounded border px-1.5 py-0.5 font-mono text-xs ${ticket.status === 'void' ? 'line-through opacity-60' : ''}`}
                  >
                    {ticket.code}
                  </span>
                ))}
              </div>
              {order.reversal ? (
                <p className="border-t pt-2">
                  {order.reversal.type === 'void' ? 'Void' : 'Refund'} {order.reversal.status}: “
                  {order.reversal.reason}”, asked by{' '}
                  {names[order.reversal.requestedBy] ?? 'a former member'}
                  {order.reversal.decidedBy
                    ? `, decided by ${names[order.reversal.decidedBy] ?? 'a former member'}`
                    : ''}
                  .
                </p>
              ) : null}
              {order.refunds.length > 0 ? (
                <ul className="flex flex-col gap-1 border-t pt-2">
                  {order.refunds.map((refund) => (
                    <li key={refund.id}>
                      Refunded {refund.ticketCount}{' '}
                      {refund.ticketCount === 1 ? 'ticket' : 'tickets'} ·{' '}
                      <span className="font-medium tabular-nums">{money(refund.amountMinor)}</span>{' '}
                      by {PAYMENT_LABEL[refund.method].toLowerCase()},{' '}
                      {formatDateTime(refund.refundedAt, timezone)} by{' '}
                      {names[refund.refundedBy] ?? 'a former member'}: “{refund.reason}”
                    </li>
                  ))}
                </ul>
              ) : null}
              {reversing ? <ReverseForm order={order} run={run} /> : null}
              {error ? <p className="text-destructive">{error}</p> : null}
            </div>
            <DialogFooter>
              {order.reversal?.status === 'pending' ? (
                <>
                  <Input
                    aria-label="Your PIN"
                    placeholder="Your PIN"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={8}
                    className="sm:max-w-32"
                    value={approvePin}
                    onChange={(event) => setApprovePin(event.target.value.replace(/\D/g, ''))}
                  />
                  <Button
                    variant="outline"
                    disabled={pending}
                    onClick={() => run(() => decideReversal(order.eventId, order.id, false))}
                  >
                    Reject
                  </Button>
                  <Button
                    disabled={pending || approvePin.length < 4}
                    onClick={() =>
                      run(() => decideReversal(order.eventId, order.id, true, approvePin))
                    }
                  >
                    Approve {order.reversal.type}
                  </Button>
                </>
              ) : order.status === 'completed' ? (
                reversing ? (
                  <>
                    <Button variant="outline" onClick={() => setReversing(false)}>
                      Back
                    </Button>
                    <Button
                      type="submit"
                      form="reverse-form"
                      variant="destructive"
                      disabled={pending}
                    >
                      Confirm
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" onClick={() => setReversing(true)}>
                    {order.refundedMinor > 0 ? 'Refund more tickets' : 'Void or refund'}
                  </Button>
                )
              ) : null}
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Voiding the whole order, or refunding some or all of its tickets (PARTIAL_REFUNDS.md).
 * A void is only for an order nothing was refunded from. The amount shown is a preview;
 * the API works out the same figure and records it.
 */
function ReverseForm({
  order,
  run,
}: {
  order: Order;
  run: (action: () => ReturnType<typeof decideReversal>) => void;
}) {
  const canVoid = order.refundedMinor === 0;
  const valid = order.tickets.filter((ticket) => ticket.status === 'valid');
  const [type, setType] = useState<'void' | 'refund'>('refund');
  const [picked, setPicked] = useState<Set<string>>(() => new Set(valid.map((t) => t.code)));
  const names = new Map(order.lines.map((line) => [line.ticketTypeId, line.name]));
  const preview = previewRefund(
    {
      lines: order.lines,
      tickets: order.tickets,
      subtotalMinor: order.subtotalMinor,
      discountMinor: order.discount?.amountMinor ?? 0,
      taxMinor: order.tax.amountMinor,
      pricesIncludeTax: order.tax.pricesIncludeTax,
      totalMinor: order.totalMinor,
      refundedMinor: order.refundedMinor,
    },
    [...picked],
  );
  const money = (minor: number) => formatMoney(minor, order.currency);
  const toggle = (code: string, on: boolean) =>
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(code);
      else next.delete(code);
      return next;
    });

  return (
    <form
      id="reverse-form"
      className="flex flex-col gap-3 border-t pt-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (type === 'refund' && picked.size === 0) return;
        const form = new FormData(event.currentTarget);
        const reason = String(form.get('reason') ?? '').trim();
        const pin = String(form.get('pin') ?? '');
        run(() =>
          type === 'void'
            ? reverseOrder(order.eventId, order.id, 'void', reason, pin)
            : refundTickets(order.eventId, order.id, [...picked], reason, pin),
        );
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="order-reversal-type">Type</Label>
        <NativeSelect
          id="order-reversal-type"
          className="w-full"
          value={type}
          onChange={(event) => setType(event.target.value === 'void' ? 'void' : 'refund')}
        >
          {canVoid ? (
            <NativeSelectOption value="void">Void: the sale was a mistake</NativeSelectOption>
          ) : null}
          <NativeSelectOption value="refund">Refund: money given back</NativeSelectOption>
        </NativeSelect>
      </div>
      {type === 'refund' ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-medium">Tickets to refund</legend>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {valid.map((ticket) => (
              <label key={ticket.code} className="flex items-center gap-2">
                <Checkbox
                  checked={picked.has(ticket.code)}
                  onCheckedChange={(on) => toggle(ticket.code, on === true)}
                />
                <span className="font-mono text-xs">{ticket.code}</span>
                <span className="text-muted-foreground">
                  {names.get(ticket.ticketTypeId) ?? 'Ticket'}
                </span>
              </label>
            ))}
          </div>
          <p className="rounded-md bg-muted px-3 py-2">
            {preview.ticketCount === 0
              ? 'Pick at least one ticket.'
              : `Refund ${money(preview.amountMinor)} for ${preview.ticketCount} ${preview.ticketCount === 1 ? 'ticket' : 'tickets'} by ${PAYMENT_LABEL[order.payment.method].toLowerCase()}${preview.final ? '. The whole order becomes refunded.' : '.'}`}
          </p>
        </fieldset>
      ) : (
        <p className="text-muted-foreground">
          Voids the whole order: {money(order.totalMinor)}, all {order.tickets.length} tickets.
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="order-reversal-reason">Reason</Label>
        <Textarea
          id="order-reversal-reason"
          name="reason"
          required
          minLength={3}
          maxLength={300}
          rows={2}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="order-reversal-pin">Your PIN</Label>
        <Input
          id="order-reversal-pin"
          name="pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          pattern="\d{4,8}"
          maxLength={8}
          required
          className="max-w-40"
        />
      </div>
      <p className="text-muted-foreground">
        The tickets become void and go back on sale. Hand back the money yourself, the way it was
        paid. Only Owners and the event’s Event Managers can do this, with the PIN an Owner set for
        them on Team.
      </p>
    </form>
  );
}
