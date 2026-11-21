'use client';

import { Banknote, CreditCard } from 'lucide-react';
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
 * other cash shows the change; card records the terminal's reference.
 */
export function ChargeDialog({
  open,
  onOpenChange,
  totalMinor,
  currency,
  summary,
  pending,
  error,
  onPay,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  totalMinor: number;
  currency: string;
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
  pending,
  error,
  onPay,
}: {
  totalMinor: number;
  currency: string;
  pending: boolean;
  error: string | null;
  onPay: (payment: SaleDraft['payment']) => void;
}) {
  const [method, setMethod] = useState<'cash' | 'card'>('cash');
  const [tendered, setTendered] = useState('');
  const [reference, setReference] = useState('');
  const money = (minor: number) => formatMoney(minor, currency);
  const tenderedMinor = parseMoney(tendered, currency);
  const enough = tenderedMinor !== null && tenderedMinor >= totalMinor;
  const digits = currencyDigits(currency);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment method">
        {(
          [
            ['cash', 'Cash', Banknote],
            ['card', 'Card', CreditCard],
          ] as const
        ).map(([value, label, Icon]) => (
          <Button
            key={value}
            type="button"
            role="radio"
            aria-checked={method === value}
            variant={method === value ? 'default' : 'outline'}
            className="h-12 text-base"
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
                  className="h-12"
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
      ) : (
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
      )}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
