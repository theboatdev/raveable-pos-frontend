'use client';

import { cn } from 'cn';
import { CircleAlert, CloudOff, Minus, Plus } from 'lucide-react';
import { useReducer, useState, useTransition } from 'react';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/format';
import type { SaleDraft } from '@/lib/pos/controller';
import { computeTotals } from '@/lib/pos/pricing';
import type { PosCustomer, Receipt } from '@/lib/pos/types';
import { ChargeDialog } from './charge-dialog';
import {
  CustomerPanel,
  type CustomerDraft,
  EMPTY_CUSTOMER,
  customerForSale,
} from './customer-panel';
import { usePos } from './pos-provider';
import { ReceiptDialog } from './receipt-dialog';
import { useNow } from './use-now';

interface Cart {
  quantities: Record<string, number>;
  discountId: string;
  customer: CustomerDraft;
  /** Bumped when the sale is cleared, to reset the number field. */
  resets: number;
}

const EMPTY: Cart = { quantities: {}, discountId: '', customer: EMPTY_CUSTOMER, resets: 0 };

type Action =
  | { type: 'add'; id: string; max: number }
  | { type: 'remove'; id: string }
  | { type: 'discount'; id: string }
  | { type: 'customer'; patch: Partial<CustomerDraft> }
  | { type: 'found'; phone: string; customer: PosCustomer | null }
  | { type: 'clear' };

function cartReducer(cart: Cart, action: Action): Cart {
  switch (action.type) {
    case 'add': {
      const current = cart.quantities[action.id] ?? 0;
      if (current >= action.max) return cart;
      return { ...cart, quantities: { ...cart.quantities, [action.id]: current + 1 } };
    }
    case 'remove': {
      const current = cart.quantities[action.id] ?? 0;
      return { ...cart, quantities: { ...cart.quantities, [action.id]: Math.max(0, current - 1) } };
    }
    case 'discount':
      return { ...cart, discountId: action.id };
    case 'customer': {
      // Number cleared: a walk-in sale, so nothing typed for the customer stays.
      if (action.patch.typed !== undefined && action.patch.typed.trim() === '') {
        return { ...cart, customer: EMPTY_CUSTOMER };
      }
      const customer = { ...cart.customer, ...action.patch };
      // A different number: what the CRM said about the last one no longer applies.
      if (action.patch.phone !== undefined && action.patch.phone !== cart.customer.phone) {
        const fromCrm = cart.customer.found?.name ?? null;
        customer.found = null;
        if (fromCrm !== null && customer.name === fromCrm) customer.name = '';
      }
      return { ...cart, customer };
    }
    case 'found': {
      if (cart.customer.phone !== action.phone) return cart;
      const previous = cart.customer.found?.name ?? '';
      const keepTyped = cart.customer.name !== '' && cart.customer.name !== previous;
      return {
        ...cart,
        customer: {
          ...cart.customer,
          found: action.customer,
          name: keepTyped ? cart.customer.name : (action.customer?.name ?? ''),
        },
      };
    }
    case 'clear':
      return { ...EMPTY, resets: cart.resets + 1 };
  }
}

const timeOf = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone }).format(new Date(iso));

/** Tickets, discount and customer on the left; the current sale and Charge on the right. */
export function SellScreen() {
  const { state, controller } = usePos();
  const session = state.session!;
  const { currency, timezone, tax } = session.organisation;
  const [cart, dispatch] = useReducer(cartReducer, EMPTY);
  const [charging, setCharging] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const now = useNow(15_000);
  const money = (minor: number) => formatMoney(minor, currency);

  // One band goes with each ticket: the cart cannot hold more tickets than bands left.
  const bandsLeft = controller.bandsLeft();
  const inCartTotal = Object.values(cart.quantities).reduce((sum, n) => sum + n, 0);
  const types = session.ticketTypes.map((type) => {
    const inCart = cart.quantities[type.id] ?? 0;
    const available = Math.max(
      0,
      Math.min(
        type.remaining - (state.pendingByType[type.id] ?? 0),
        bandsLeft - inCartTotal + inCart,
      ),
    );
    const notYet =
      type.salesStartAt !== null && now > 0 && now < new Date(type.salesStartAt).getTime();
    const ended = type.salesEndAt !== null && now > new Date(type.salesEndAt).getTime();
    return {
      ...type,
      inCart,
      available,
      sellable: session.event.selling && !notYet && !ended && available > 0,
      notYet,
      ended,
    };
  });
  const lines = types
    .filter((type) => type.inCart > 0)
    .map((type) => ({ type, quantity: type.inCart, unitPriceMinor: type.priceMinor }));
  const preset = session.discountPresets.find((p) => p.id === cart.discountId) ?? null;
  const totals = computeTotals({ lines, discount: preset, tax });
  const offlineBlocked = now > 0 && !state.online && !controller.canSellOffline(now);
  const customer = customerForSale(cart.customer);
  const soldHere = session.ticketTypes.reduce((sum, type) => sum + type.sold, 0);
  const salesEnd = session.ticketTypes
    .map((type) => type.salesEndAt)
    .filter((end): end is string => end !== null && new Date(end).getTime() > now)
    .sort()[0];

  const pay = (payment: SaleDraft['payment']) => {
    setError(null);
    if (customer === 'invalid') return setError('Check the customer’s mobile number.');
    startTransition(async () => {
      const result = await controller.sell({
        lines: lines.map((line) => ({ ticketTypeId: line.type.id, quantity: line.quantity })),
        discountId: preset?.id ?? null,
        payment,
        customer,
      });
      if (result.ok) {
        setCharging(false);
        setReceipt(result.receipt);
        dispatch({ type: 'clear' });
      } else {
        setError(result.message);
      }
    });
  };

  const failed = state.outbox.filter((entry) => entry.error);
  const canCharge =
    lines.length > 0 && session.event.selling && !offlineBlocked && customer !== 'invalid';

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] md:grid-cols-[1fr_22rem] md:grid-rows-1 lg:grid-cols-[1fr_26rem]">
      <section className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-3 sm:p-4 md:gap-5 md:p-6">
        {!session.event.selling ? (
          <Alert>
            <CircleAlert />
            <AlertTitle>This event is not on sale</AlertTitle>
            <AlertDescription>
              An organiser puts it on sale from the event’s settings.
            </AlertDescription>
          </Alert>
        ) : null}
        {!state.online ? (
          <Alert variant={offlineBlocked ? 'destructive' : 'default'}>
            <CloudOff />
            <AlertTitle>{offlineBlocked ? 'Offline for too long' : 'Offline'}</AlertTitle>
            <AlertDescription>
              {offlineBlocked
                ? `This till has not reached Raveable for over ${session.offlineLimitHours} hours. Connect to keep selling.`
                : 'Sales are saved on this device and sync when the connection returns. Availability may be out of date.'}
            </AlertDescription>
          </Alert>
        ) : null}
        {failed.length > 0 ? (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertTitle>
              {failed.length} {failed.length === 1 ? 'sale' : 'sales'} could not sync
            </AlertTitle>
            <AlertDescription>
              {failed[0]!.error!.message} The sales are kept on this device. Tell an organiser.
            </AlertDescription>
            <AlertAction>
              <Button size="sm" variant="outline" onClick={() => void controller.retryFailed()}>
                Retry
              </Button>
            </AlertAction>
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-xl font-semibold md:text-2xl">Tickets</h2>
          <p className="text-sm text-muted-foreground">
            {bandsLeft} of {session.pos.bandsIssued} bands left · {soldHere} sold at this gate
            {salesEnd ? ` · on sale until ${timeOf(salesEnd, timezone)}` : ''}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          {types.map((type) => {
            const left = type.available - type.inCart;
            const low = left > 0 && left <= Math.max(5, Math.ceil(type.allocated * 0.1));
            const selected = type.inCart > 0;
            return (
              <button
                key={type.id}
                type="button"
                disabled={!type.sellable || type.inCart >= type.available || offlineBlocked}
                onClick={() => dispatch({ type: 'add', id: type.id, max: type.available })}
                aria-label={`${type.name}, ${money(type.priceMinor)}${selected ? `, ${type.inCart} in the sale` : ''}`}
                className={cn(
                  'flex min-h-28 min-w-0 flex-col items-start justify-between gap-2 rounded-2xl border bg-card p-3 text-left transition-[background-color,border-color,transform] hover:bg-muted/60 active:scale-[0.98] disabled:cursor-not-allowed sm:min-h-36 sm:gap-3 sm:p-5',
                  selected && 'border-primary bg-primary/5 ring-1 ring-primary',
                  !type.sellable && 'opacity-60',
                )}
              >
                <span className="flex w-full items-start justify-between gap-2">
                  <span className="min-w-0 text-base leading-tight font-semibold break-words sm:text-lg">
                    {type.name}
                  </span>
                  {selected ? (
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground tabular-nums">
                      {type.inCart}
                    </span>
                  ) : null}
                </span>
                <span className="text-xl font-bold tabular-nums sm:text-2xl md:text-xl lg:text-2xl xl:text-3xl">
                  {money(type.priceMinor)}
                </span>
                <span
                  className={cn(
                    'text-xs sm:text-sm',
                    type.notYet || type.ended
                      ? 'text-muted-foreground'
                      : type.available === 0
                        ? 'text-destructive'
                        : low
                          ? 'font-medium text-amber-600 dark:text-amber-500'
                          : 'text-muted-foreground',
                  )}
                >
                  {type.notYet
                    ? 'Not on sale yet'
                    : type.ended
                      ? 'Sales ended'
                      : type.available === 0
                        ? bandsLeft === 0
                          ? 'Sold out · no bands left'
                          : 'Sold out · allocation used'
                        : `${left} left at this gate`}
                </span>
              </button>
            );
          })}
          {types.length === 0 ? (
            <p className="col-span-full text-sm text-muted-foreground">
              No tickets are allocated to this gate. An Owner allocates them on Gates &amp; POS.
            </p>
          ) : null}
        </div>

        {session.discountPresets.length > 0 ? (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Discount</h3>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Discount">
              {[
                { id: '', label: 'No discount' },
                ...session.discountPresets.map((p) => ({
                  id: p.id,
                  label: `${p.name} · ${p.type === 'percent' ? `${p.value}%` : money(p.value)}`,
                })),
              ].map((option) => (
                <Button
                  key={option.id || 'none'}
                  type="button"
                  role="radio"
                  aria-checked={cart.discountId === option.id}
                  variant={cart.discountId === option.id ? 'default' : 'outline'}
                  className="h-11 rounded-full px-4 sm:px-5"
                  onClick={() => dispatch({ type: 'discount', id: option.id })}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        <CustomerPanel
          draft={cart.customer}
          resetKey={cart.resets}
          onChange={(patch) => dispatch({ type: 'customer', patch })}
          onFound={(phone, found) => dispatch({ type: 'found', phone, customer: found })}
        />
      </section>

      <aside className="flex min-h-0 flex-col border-t bg-background shadow-[0_-4px_12px_-6px_rgb(0_0_0/0.15)] md:border-t-0 md:border-l md:shadow-none">
        <div className="flex items-center justify-between px-3 pt-2 sm:px-4 md:px-6 md:pt-6 md:pb-2">
          <h2 className="text-base font-semibold md:text-2xl">Current sale</h2>
          <Button
            variant="ghost"
            disabled={pending || (lines.length === 0 && !cart.customer.typed && !cart.discountId)}
            onClick={() => dispatch({ type: 'clear' })}
          >
            Clear
          </Button>
        </div>
        <div className="max-h-[22dvh] overflow-y-auto px-3 sm:px-4 md:max-h-none md:min-h-24 md:flex-1 md:px-6">
          {lines.length === 0 ? (
            <p className="py-1 text-sm text-muted-foreground md:py-2">Tap a ticket to add it.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {lines.map((line) => (
                <li
                  key={line.type.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/60 p-2 sm:gap-x-3 sm:p-3"
                >
                  <div className="min-w-24 flex-1 sm:min-w-28">
                    <p className="leading-tight font-semibold">{line.type.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {money(line.unitPriceMinor)} each
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-2 sm:gap-3">
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-10"
                      aria-label={`One less ${line.type.name}`}
                      onClick={() => dispatch({ type: 'remove', id: line.type.id })}
                    >
                      <Minus />
                    </Button>
                    <span className="w-6 text-center text-lg font-semibold tabular-nums">
                      {line.quantity}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-10"
                      aria-label={`One more ${line.type.name}`}
                      disabled={line.quantity >= line.type.available}
                      onClick={() =>
                        dispatch({ type: 'add', id: line.type.id, max: line.type.available })
                      }
                    >
                      <Plus />
                    </Button>
                    <span className="min-w-20 shrink-0 text-right text-sm font-semibold tabular-nums sm:min-w-24 sm:text-base">
                      {money(line.unitPriceMinor * line.quantity)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-2 p-3 sm:p-4 md:gap-3 md:border-t md:p-6">
          <dl className="flex flex-col gap-1 text-sm md:gap-1.5">
            <div className="hidden justify-between md:flex">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="tabular-nums">{money(totals.subtotalMinor)}</dd>
            </div>
            <div
              className={cn('flex justify-between', totals.discountMinor === 0 && 'hidden md:flex')}
            >
              <dt className="text-muted-foreground">Discount{preset ? ` · ${preset.name}` : ''}</dt>
              <dd className="tabular-nums">
                {totals.discountMinor > 0 ? '−' : ''}
                {money(totals.discountMinor)}
              </dd>
            </div>
            {totals.taxMinor > 0 ? (
              <div className="flex justify-between">
                <dt className="text-muted-foreground">
                  {tax.name} {tax.ratePercent}%{tax.pricesIncludeTax ? ' (included)' : ''}
                </dt>
                <dd className="tabular-nums">{money(totals.taxMinor)}</dd>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between md:mt-2">
              <dt className="text-base font-semibold md:text-lg">Total</dt>
              <dd className="text-2xl font-bold tabular-nums md:text-3xl">
                {money(totals.totalMinor)}
              </dd>
            </div>
          </dl>
          <Button
            size="lg"
            className="h-12 text-lg md:h-14"
            disabled={pending || !canCharge}
            onClick={() => {
              setError(null);
              setCharging(true);
            }}
          >
            Charge {money(totals.totalMinor)}
          </Button>
          <p
            className={cn(
              'text-center text-xs text-muted-foreground',
              customer !== 'invalid' && 'hidden md:block',
            )}
          >
            {customer === 'invalid'
              ? 'Finish the mobile number, or clear it for a walk-in sale.'
              : 'Exact cash finishes the sale in 2 taps'}
          </p>
        </div>
      </aside>

      <ChargeDialog
        open={charging}
        onOpenChange={(open) => {
          if (!pending) setCharging(open);
        }}
        totalMinor={totals.totalMinor}
        currency={currency}
        bankAccount={session.organisation.bankAccount ?? null}
        summary={lines.map((line) => `${line.quantity} × ${line.type.name}`).join(', ')}
        pending={pending}
        error={error}
        onPay={pay}
      />
      <ReceiptDialog receipt={receipt} timezone={timezone} onClose={() => setReceipt(null)} />
    </div>
  );
}
