'use client';

import { cn } from 'cn';
import { Printer, RotateCw } from 'lucide-react';
import { useCallback, useEffect, useState, useTransition } from 'react';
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
import { PAYMENT_LABEL, formatMoney } from '@/lib/format';
import { isSale, type PosSale } from '@/lib/pos/types';
import { usePos } from './pos-provider';
import { ReceiptView } from './receipt-dialog';
import { ReversalDialog } from './reversal-dialog';

const time = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone }).format(new Date(iso));

function SaleStatus({ sale }: { sale: PosSale }) {
  if (sale.receipt.pendingSync) return <Badge variant="outline">Waiting to sync</Badge>;
  if (sale.status === 'voided') return <Badge variant="destructive">Voided</Badge>;
  if (sale.status === 'refunded') return <Badge variant="destructive">Refunded</Badge>;
  if (sale.reversal === 'pending') {
    return (
      <Badge variant="outline">
        {sale.reversalType === 'refund' ? 'Refund' : 'Void'} awaiting approval
      </Badge>
    );
  }
  if (sale.receipt.refundedMinor) return <Badge variant="outline">Partly refunded</Badge>;
  return <Badge variant="secondary">Paid</Badge>;
}

/**
 * What the person signed in can do with a sale now: only an Owner or the event's Event
 * Manager voids, refunds or approves (backend ADR-0013).
 */
function actionFor(sale: PosSale, canApprove: boolean): 'reverse' | 'approve' | null {
  if (!canApprove || !sale.orderId || sale.receipt.pendingSync) return null;
  if ((sale.status ?? 'completed') !== 'completed') return null;
  if (sale.reversal === 'pending') return 'approve';
  return 'reverse';
}

/**
 * Every sale at this gate's POS, by every cashier: this drawer's or all of them, from
 * the API, with this device's unsynced sales on top. A sale opens its receipt to print
 * again; voids and refunds are done here with a manager's PIN (backend ADR-0013).
 */
export function OrdersTab() {
  const { state, controller } = usePos();
  const session = state.session!;
  const { timezone } = session.organisation;
  // Your own drawer: open, or ended and waiting to be counted.
  const shiftId = state.shift?.id ?? state.ended?.id;
  const [scope, setScope] = useState<'drawer' | 'all'>(shiftId ? 'drawer' : 'all');
  const [server, setServer] = useState<PosSale[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [open, setOpen] = useState<PosSale | null>(null);
  const [reversing, setReversing] = useState<PosSale | null>(null);
  const [loading, startLoading] = useTransition();
  const syncedAt = state.lastSyncAt;
  const effectiveScope = shiftId ? scope : 'all';

  const load = useCallback(() => {
    startLoading(async () => {
      const result = await controller.fetchSales(effectiveScope);
      if (result.ok) {
        setServer(result.sales);
        setMessage(null);
      } else {
        setMessage(result.message);
      }
    });
  }, [controller, effectiveScope]);

  // Reload when the scope or the drawer changes, and after each sync.
  useEffect(() => {
    load();
  }, [load, shiftId, syncedAt]);

  const known = new Set(server.map((sale) => sale.clientOrderId));
  // This device's unsynced sales always show; its others only when the list cannot load.
  const local = state.recent.filter(
    (sale) => !known.has(sale.clientOrderId) && (sale.receipt.pendingSync || message !== null),
  );
  const sales = [...local, ...server].sort((a, b) =>
    b.receipt.soldAt.localeCompare(a.receipt.soldAt),
  );
  const waiting = new Map(
    state.outbox.flatMap((entry) =>
      isSale(entry) ? [[entry.clientOrderId, entry.payload.customer]] : [],
    ),
  );
  const customerOf = (sale: PosSale) => {
    const listed = sale.customer ?? waiting.get(sale.clientOrderId) ?? null;
    if (!listed) return 'Walk-in';
    if (listed.name) return listed.name;
    if (listed.phone?.includes('•')) return listed.phone;
    // Unsynced sales hold the full number; show only its end, as the API does.
    const digits = (listed.phone ?? '').replace(/\D/g, '');
    return digits.length > 4 ? `•••• ${digits.slice(-4)}` : 'Walk-in';
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold">
            {effectiveScope === 'drawer' ? 'Your orders this shift' : 'All orders at this POS'}
          </h2>
          <div className="flex gap-1" role="radiogroup" aria-label="Which orders">
            {(
              [
                ['drawer', 'Your shift'],
                ['all', 'All'],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                size="sm"
                role="radio"
                aria-checked={effectiveScope === value}
                variant={effectiveScope === value ? 'secondary' : 'ghost'}
                disabled={value === 'drawer' && !shiftId}
                onClick={() => setScope(value)}
              >
                {label}
              </Button>
            ))}
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Reload orders"
              disabled={loading}
              onClick={load}
            >
              <RotateCw className={cn(loading && 'animate-spin')} />
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {session.user.canApprove
            ? 'Voids and refunds need a reason and your PIN'
            : 'Only an Owner or this event’s Event Manager, signed in here, can void or refund'}
        </p>
      </div>

      {notice ? (
        <p className="rounded-xl border bg-muted/60 px-4 py-3 text-sm font-medium" role="status">
          {notice}
        </p>
      ) : null}
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}

      {sales.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {loading ? 'Loading orders…' : 'No orders yet.'}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="hidden grid-cols-[7rem_4rem_1fr_5rem_8rem_11rem_9rem] gap-3 px-4 text-xs font-medium text-muted-foreground lg:grid">
            <span>Order</span>
            <span>Time</span>
            <span>Items · customer</span>
            <span>Method</span>
            <span className="text-right">Total</span>
            <span>Status</span>
            <span />
          </div>
          {sales.map((sale) => {
            const action = actionFor(sale, session.user.canApprove);
            return (
              <div
                key={sale.clientOrderId}
                onClick={() => setOpen(sale)}
                className="grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-xl border bg-card px-4 py-3 transition-colors hover:bg-muted/40 lg:grid-cols-[7rem_4rem_1fr_5rem_8rem_11rem_9rem]"
              >
                <button
                  type="button"
                  className="justify-self-start rounded font-mono font-medium hover:underline"
                  onClick={(event) => {
                    event.stopPropagation();
                    setOpen(sale);
                  }}
                  aria-label={`Order #${sale.receipt.ref}: open the receipt`}
                >
                  #{sale.receipt.ref}
                </button>
                <span className="text-sm text-muted-foreground tabular-nums lg:text-base">
                  {time(sale.receipt.soldAt, timezone)}
                </span>
                <span className="col-span-2 truncate lg:col-span-1">
                  {sale.receipt.lines.map((l) => `${l.quantity} × ${l.name}`).join(', ')} ·{' '}
                  <span className="text-muted-foreground">{customerOf(sale)}</span>
                </span>
                <span className="text-sm">{PAYMENT_LABEL[sale.receipt.payment.method]}</span>
                <span className="text-right font-semibold tabular-nums">
                  {formatMoney(
                    sale.receipt.totalMinor - (sale.receipt.refundedMinor ?? 0),
                    sale.receipt.currency,
                  )}
                </span>
                <span>
                  <SaleStatus sale={sale} />
                </span>
                <span className="col-span-2 flex justify-end lg:col-span-1">
                  {action ? (
                    <Button
                      variant="outline"
                      className={cn(
                        'h-10 w-full lg:w-36',
                        action === 'reverse' &&
                          'border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive',
                      )}
                      disabled={!state.online}
                      onClick={(event) => {
                        event.stopPropagation();
                        setNotice(null);
                        setReversing(sale);
                      }}
                    >
                      {action === 'approve' ? 'Approve' : 'Void / refund'}
                    </Button>
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <SaleDialog
        sale={open}
        timezone={timezone}
        onClose={() => setOpen(null)}
        onReverse={(sale) => {
          setOpen(null);
          setNotice(null);
          setReversing(sale);
        }}
      />
      <ReversalDialog
        sale={reversing}
        onClose={() => setReversing(null)}
        onDone={(text) => {
          setReversing(null);
          setNotice(text);
          load();
        }}
      />
    </section>
  );
}

function SaleDialog({
  sale,
  timezone,
  onClose,
  onReverse,
}: {
  sale: PosSale | null;
  timezone: string;
  onClose: () => void;
  onReverse: (sale: PosSale) => void;
}) {
  const { state } = usePos();
  const action = sale ? actionFor(sale, state.session?.user.canApprove ?? false) : null;
  return (
    <Dialog open={sale !== null} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Order #{sale?.receipt.ref} {sale ? <SaleStatus sale={sale} /> : null}
          </DialogTitle>
          <DialogDescription>
            {sale?.receipt.pendingSync
              ? 'Stored on this device, waiting to sync.'
              : 'Recorded in Raveable.'}
          </DialogDescription>
        </DialogHeader>
        {sale ? <ReceiptView receipt={sale.receipt} timezone={timezone} /> : null}
        <DialogFooter>
          {sale && action ? (
            <Button variant="outline" disabled={!state.online} onClick={() => onReverse(sale)}>
              {action === 'approve' ? 'Approve' : 'Void / refund'}
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => window.print()}>
            <Printer />
            Print again
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
