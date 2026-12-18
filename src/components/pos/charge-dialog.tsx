'use client';

import { Banknote, CreditCard, Landmark } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { currencyDigits, formatMoney, parseMoney } from '@/lib/format';
import type { BankAccount } from '@/lib/api/types';
import type { SaleDraft } from '@/lib/pos/controller';

/** Notes and round amounts a customer is likely to hand over, in major units. */
const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];

/** Up to three amounts just above the total, for one-tap cash. */
export function quickTenders(totalMinor: number, currency: string): number[] {
  if (totalMinor <= 0) return [];
  const unit = 10 ** currencyDigits(currency);
  const amounts = new Set<number>();
  for (const step of STEPS) {
    const stepMinor = step * unit;
    const amount = Math.ceil(totalMinor / stepMinor) * stepMinor;
    if (amount > totalMinor) amounts.add(amount);
  }
  return [...amounts].sort((a, b) => a - b).slice(0, 3);
}

/**
 * Taking payment: exact cash finishes the sale at once (Charge, then Exact: two taps);
 * other cash shows the change; card records the terminal's reference; bank transfer shows
 * where to send it and completes once the cashier has seen it arrive.
 */
export function ChargeDialog({
  open,
  onOpenChange,
  totalMinor,
  currency,
  bankAccount,
  summary,
  pending,
  error,
  onPay,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  totalMinor: number;
  currency: string;
  /** The organisation's account for bank transfers, from Settings. */
  bankAccount: BankAccount | null;
  /** What is being sold, for example "2 × General". */
  summary: string;
  pending: boolean;
  error: string | null;
  onPay: (payment: SaleDraft['payment']) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Charge {formatMoney(totalMinor, currency)}</DialogTitle>
          <DialogDescription>{summary}</DialogDescription>
        </DialogHeader>
        {open ? (
          <Payment
            totalMinor={totalMinor}
            currency={currency}
            bankAccount={bankAccount}
            pending={pending}
            error={error}
            onPay={onPay}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Payment({
  totalMinor,
  currency,
  bankAccount,
  pending,
  error,
  onPay,
}: {
  totalMinor: number;
  currency: string;
  bankAccount: BankAccount | null;
  pending: boolean;
  error: string | null;
  onPay: (payment: SaleDraft['payment']) => void;
}) {
  const [method, setMethod] = useState<SaleDraft['payment']['method']>('cash');
  const [tendered, setTendered] = useState('');
  const [reference, setReference] = useState('');
  const money = (minor: number) => formatMoney(minor, currency);
  const tenderedMinor = parseMoney(tendered, currency);
  const enough = tenderedMinor !== null && tenderedMinor >= totalMinor;
  const digits = currencyDigits(currency);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Payment method">
        {(
          [
            ['cash', 'Cash', Banknote],
            ['card', 'Card', CreditCard],
            ['bank_transfer', 'Transfer', Landmark],
          ] as const
        ).map(([value, label, Icon]) => (
          <Button
            key={value}
            type="button"
            role="radio"
            aria-checked={method === value}
            variant={method === value ? 'default' : 'outline'}
            className="h-12 min-w-0 px-2 text-sm sm:text-base"
            onClick={() => setMethod(value)}
          >
            <Icon />
            {label}
          </Button>
        ))}
      </div>

      {method === 'cash' ? (
        <>
          <Button
            size="lg"
            className="h-14 text-base"
            disabled={pending}
            onClick={() => onPay({ method: 'cash', tenderedMinor: totalMinor })}
          >
            Exact cash · {money(totalMinor)}
          </Button>
          {quickTenders(totalMinor, currency).length > 0 ? (
            <div className="grid grid-cols-3 gap-2">
              {quickTenders(totalMinor, currency).map((amount) => (
                <Button
                  key={amount}
                  type="button"
                  variant="outline"
                  className="h-auto min-h-12 min-w-0 px-1.5 py-1 text-xs whitespace-normal sm:text-sm"
                  aria-pressed={tenderedMinor === amount}
                  onClick={() => setTendered((amount / 10 ** digits).toFixed(digits))}
                >
                  {money(amount)}
                </Button>
              ))}
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pos-tendered">Cash received ({currency})</Label>
            <Input
              id="pos-tendered"
              inputMode="decimal"
              className="h-12 text-lg md:text-lg"
              value={tendered}
              onChange={(event) => setTendered(event.target.value)}
            />
          </div>
          <div className="flex items-center justify-between rounded-xl bg-muted px-4 py-3">
            <span className="font-medium">Change to give</span>
            <span className="text-2xl font-bold tabular-nums">
              {enough ? money(tenderedMinor - totalMinor) : '—'}
            </span>
          </div>
          <Button
            size="lg"
            className="h-12 text-base"
            variant="outline"
            disabled={pending || !enough}
            onClick={() => onPay({ method: 'cash', tenderedMinor: tenderedMinor! })}
          >
            Complete sale
          </Button>
        </>
      ) : method === 'card' ? (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pos-card-ref">Card terminal reference (optional)</Label>
            <Input
              id="pos-card-ref"
              className="h-12"
              maxLength={40}
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            />
          </div>
          <Button
            size="lg"
            className="h-14 text-base"
            disabled={pending}
            onClick={() => onPay({ method: 'card', reference: reference.trim() })}
          >
            Card approved · complete sale
          </Button>
        </>
      ) : (
        <>
          {bankAccount ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-muted px-4 py-3 text-sm">
              <dt className="text-muted-foreground">Bank</dt>
              <dd className="font-medium">
                {bankAccount.bankName}
                {bankAccount.branch ? `, ${bankAccount.branch}` : ''}
              </dd>
              <dt className="text-muted-foreground">Account name</dt>
              <dd className="font-medium">{bankAccount.accountName}</dd>
              <dt className="text-muted-foreground">Account no.</dt>
              <dd className="font-mono text-base font-semibold select-all">
                {bankAccount.accountNumber}
              </dd>
              <dt className="text-muted-foreground">Amount</dt>
              <dd className="font-semibold tabular-nums">{money(totalMinor)}</dd>
            </dl>
          ) : (
            <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
              No bank account is set for this organisation. An Owner can add one in Settings.
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pos-transfer-ref">Transfer reference or payer name (optional)</Label>
            <Input
              id="pos-transfer-ref"
              className="h-12"
              maxLength={40}
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            />
          </div>
          <Button
            size="lg"
            className="h-14 text-base"
            disabled={pending}
            onClick={() => onPay({ method: 'bank_transfer', reference: reference.trim() })}
          >
            Transfer received · complete sale
          </Button>
        </>
      )}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
