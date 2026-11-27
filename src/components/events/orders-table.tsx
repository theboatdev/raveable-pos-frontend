'use client';

import { CloudOff, TriangleAlert } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Badge } from '@/components/ui/badge';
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
import { decideReversal, reverseOrder } from '@/lib/actions/orders';
import type { Order } from '@/lib/api/types';
import { PAYMENT_LABEL, formatDateTime, formatMoney } from '@/lib/format';

const STATUS_LABEL = { completed: 'Completed', voided: 'Voided', refunded: 'Refunded' } as const;

function OrderBadges({ order }: { order: Order }) {
  return (
    <span className="flex flex-wrap gap-1">
      <Badge variant={order.status === 'completed' ? 'outline' : 'secondary'}>
        {STATUS_LABEL[order.status]}
      </Badge>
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
      <Table>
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
              <TableCell className="text-right tabular-nums">{order.tickets.length}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoney(order.totalMinor, order.currency)}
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
              {reversing ? (
                <form
                  id="reverse-form"
                  className="flex flex-col gap-3 border-t pt-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    run(() =>
                      reverseOrder(
                        order.eventId,
                        order.id,
                        form.get('type') === 'refund' ? 'refund' : 'void',
                        String(form.get('reason') ?? '').trim(),
                        String(form.get('pin') ?? ''),
                      ),
                    );
                  }}
                >
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="order-reversal-type">Type</Label>
                    <NativeSelect
                      id="order-reversal-type"
                      name="type"
                      className="w-full"
                      defaultValue="refund"
                    >
                      <NativeSelectOption value="void">
                        Void: the sale was a mistake
                      </NativeSelectOption>
                      <NativeSelectOption value="refund">
                        Refund: money given back
                      </NativeSelectOption>
                    </NativeSelect>
                  </div>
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
                    The tickets become void and go back on sale. Hand back any money yourself. Only
                    Owners and the event’s Event Managers can do this, with the PIN an Owner set for
                    them on Team.
                  </p>
                </form>
              ) : null}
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
                    Void or refund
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
