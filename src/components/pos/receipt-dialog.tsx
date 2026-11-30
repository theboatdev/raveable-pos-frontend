'use client';

import { CloudOff, Printer } from 'lucide-react';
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
import { PAYMENT_LABEL, formatDateTime, formatMoney } from '@/lib/format';
import type { Receipt } from '@/lib/pos/types';

export function ReceiptView({ receipt, timezone }: { receipt: Receipt; timezone: string }) {
  const money = (minor: number) => formatMoney(minor, receipt.currency);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-mono font-medium">#{receipt.ref}</span>
        <span className="text-muted-foreground">{formatDateTime(receipt.soldAt, timezone)}</span>
      </div>
      <ul className="flex flex-col gap-1">
        {receipt.lines.map((line) => (
          <li key={line.name} className="flex justify-between gap-2">
            <span>
              {line.quantity} × {line.name}
            </span>
            <span className="tabular-nums">{money(line.unitPriceMinor * line.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="flex flex-col gap-1 border-t pt-2">
        {receipt.discount ? (
          <div className="flex justify-between">
            <dt>Discount: {receipt.discount.name}</dt>
            <dd className="tabular-nums">−{money(receipt.discount.amountMinor)}</dd>
          </div>
        ) : null}
        {receipt.tax.amountMinor > 0 ? (
          <div className="flex justify-between text-muted-foreground">
            <dt>
              {receipt.tax.name} {receipt.tax.ratePercent}%
              {receipt.tax.inclusive ? ' (included)' : ''}
            </dt>
            <dd className="tabular-nums">{money(receipt.tax.amountMinor)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between text-base font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{money(receipt.totalMinor)}</dd>
        </div>
        {receipt.payment.method === 'cash' ? (
          <>
            <div className="flex justify-between">
              <dt>Cash</dt>
              <dd className="tabular-nums">{money(receipt.payment.tenderedMinor)}</dd>
            </div>
            <div className="flex justify-between font-medium">
              <dt>Change</dt>
              <dd className="tabular-nums">{money(receipt.payment.changeMinor)}</dd>
            </div>
          </>
        ) : (
          <div className="flex justify-between">
            <dt>{PAYMENT_LABEL[receipt.payment.method]}</dt>
            <dd>{receipt.payment.reference || '—'}</dd>
          </div>
        )}
      </dl>
      <div className="flex flex-col gap-1 border-t pt-2">
        <span className="font-medium">Tickets</span>
        <ul className="grid gap-1 sm:grid-cols-2">
          {receipt.tickets.map((ticket) => (
            <li key={ticket.code} className="flex justify-between gap-2 rounded border px-2 py-1">
              <span className="truncate text-muted-foreground">{ticket.name}</span>
              <span className="font-mono tracking-wider">{ticket.code}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Shown after a sale. Printing uses the browser's print dialog. */
export function ReceiptDialog({
  receipt,
  timezone,
  onClose,
}: {
  receipt: Receipt | null;
  timezone: string;
  onClose: () => void;
}) {
  return (
    <Dialog open={receipt !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Sale complete
            {receipt?.pendingSync ? (
              <Badge variant="secondary" className="gap-1">
                <CloudOff className="size-3" /> Saved on device
              </Badge>
            ) : null}
          </DialogTitle>
          <DialogDescription>
            {receipt?.pendingSync
              ? 'Raveable could not be reached. The sale is stored here and syncs automatically.'
              : 'Hand over the tickets and any change.'}
          </DialogDescription>
        </DialogHeader>
        {receipt ? <ReceiptView receipt={receipt} timezone={timezone} /> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer />
            Print
          </Button>
          <Button onClick={onClose}>New sale</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
