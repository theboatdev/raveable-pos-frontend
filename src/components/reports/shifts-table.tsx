'use client';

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
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { countShift, reviewShift } from '@/lib/actions/shifts';
import type { Shift } from '@/lib/api/types';
import { formatDateTime, formatMoney, parseMoney } from '@/lib/format';

const STATUS = {
  open: 'Open',
  ended: 'To count',
  closed: 'Needs review',
  reviewed: 'Reviewed',
} as const;

/** Waiting for a manager: a tray to count, or a cash-up to sign off. */
const needsAction = (shift: Shift) => shift.status === 'ended' || shift.status === 'closed';

const uncounted = (shift: Shift) => shift.status === 'open' || shift.status === 'ended';

export function Variance({ minor, currency }: { minor: number | null; currency: string }) {
  if (minor === null) return <span className="text-muted-foreground">—</span>;
  const tone = minor === 0 ? '' : minor < 0 ? 'text-destructive' : 'text-amber-600';
  return (
    <span className={`tabular-nums ${tone}`}>
      {minor > 0 ? '+' : minor < 0 ? '−' : ''}
      {formatMoney(Math.abs(minor), currency)}
    </span>
  );
}

/**
 * Cash drawers, one per cashier (backend ADR-0014), with their cash-up. Until a tray is
 * counted its expected cash stays hidden, so the count is blind. With `canReview`, a
 * manager counts a tray (from any device, after the cashier's End shift) and signs off
 * the cash-up.
 */
export function ShiftsTable({
  shifts,
  names,
  currency,
  timezone,
  canReview,
  showEvent = false,
}: {
  shifts: Shift[];
  names: Record<string, string>;
  currency: string;
  timezone: string;
  canReview: boolean;
  showEvent?: boolean;
}) {
  const money = (minor: number | null) => (minor === null ? '—' : formatMoney(minor, currency));
  const person = (userId: string) => names[userId] ?? 'a former member';
  if (shifts.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No drawers opened yet. Each cashier opens their own drawer on the POS before selling.
      </p>
    );
  }
  return (
    <>
      {/* Phones and tablets: one card per drawer, with the cash-up figures and the manager's action. */}
      <ul className="flex flex-col gap-2 lg:hidden">
        {shifts.map((shift) => (
          <li key={shift.id} className="flex flex-col gap-2 rounded-xl border bg-card p-3 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {showEvent ? (
                  <p className="truncate text-xs text-muted-foreground">{shift.eventName}</p>
                ) : null}
                <p className="truncate font-medium">
                  {shift.gateName} · {person(shift.openedBy)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(shift.openedAt, timezone)}
                  {shift.endedAt
                    ? ` – ${formatDateTime(shift.endedAt, timezone)}`
                    : ' · still open'}
                </p>
              </div>
              <Badge variant={needsAction(shift) ? 'default' : 'outline'} className="shrink-0">
                {STATUS[shift.status]}
              </Badge>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
              <dt className="text-muted-foreground">Opening cash</dt>
              <dd className="text-right tabular-nums">
                {money(shift.openingCountedMinor ?? shift.openingFloatMinor)}
              </dd>
              <dt className="text-muted-foreground">Cash sales</dt>
              <dd className="text-right tabular-nums">
                {uncounted(shift) ? '—' : money(shift.cashSalesMinor)}
              </dd>
              <dt className="text-muted-foreground">Expected</dt>
              <dd className="text-right tabular-nums">
                {uncounted(shift) ? (
                  <span className="text-xs text-muted-foreground">After the count</span>
                ) : (
                  money(shift.expectedCashMinor)
                )}
              </dd>
              <dt className="text-muted-foreground">Counted</dt>
              <dd className="text-right tabular-nums">{money(shift.countedCashMinor)}</dd>
              <dt className="text-muted-foreground">Variance</dt>
              <dd className="text-right">
                <Variance minor={shift.varianceMinor} currency={currency} />
              </dd>
              <dt className="text-muted-foreground">Bands left</dt>
              <dd className="text-right tabular-nums">
                {shift.countedBandsLeft === null
                  ? '—'
                  : `${shift.countedBandsLeft} / ${Math.max(0, shift.expectedBandsLeft)}`}
                {shift.bandsVariance ? (
                  <span className={shift.bandsVariance < 0 ? 'text-destructive' : 'text-amber-600'}>
                    {' '}
                    ({shift.bandsVariance > 0 ? '+' : ''}
                    {shift.bandsVariance})
                  </span>
                ) : null}
              </dd>
            </dl>
            <p className="text-xs text-muted-foreground">
              Card {money(shift.cardSalesMinor)}
              {shift.transferSalesMinor ? ` · transfer ${money(shift.transferSalesMinor)}` : ''}
              {shift.cashExpensesMinor ? ` · paid out ${money(shift.cashExpensesMinor)}` : ''}
              {shift.review ? ` · reviewed by ${person(shift.review.by)}` : ''}
            </p>
            {canReview && shift.status !== 'reviewed' ? (
              <CashUpButton shift={shift} cashier={person(shift.openedBy)} currency={currency} />
            ) : null}
          </li>
        ))}
      </ul>
      <Table className="hidden lg:table">
        <TableHeader>
          <TableRow>
            {showEvent ? <TableHead>Event</TableHead> : null}
            <TableHead>Gate · cashier</TableHead>
            <TableHead>Opened</TableHead>
            <TableHead>Ended</TableHead>
            <TableHead className="text-right">Opening cash</TableHead>
            <TableHead className="text-right">Cash sales</TableHead>
            <TableHead className="text-right">Expected</TableHead>
            <TableHead className="text-right">Counted</TableHead>
            <TableHead className="text-right">Variance</TableHead>
            <TableHead className="text-right">Bands left</TableHead>
            <TableHead>Status</TableHead>
            {canReview ? <TableHead /> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {shifts.map((shift) => (
            <TableRow key={shift.id}>
              {showEvent ? <TableCell>{shift.eventName}</TableCell> : null}
              <TableCell>
                <span className="font-medium">{shift.gateName}</span>
                <span className="block text-sm">{person(shift.openedBy)}</span>
              </TableCell>
              <TableCell className="text-sm">{formatDateTime(shift.openedAt, timezone)}</TableCell>
              <TableCell className="text-sm">
                {shift.endedAt ? formatDateTime(shift.endedAt, timezone) : '—'}
                {shift.endedBy && shift.endedBy !== shift.openedBy ? (
                  <span className="block text-xs text-muted-foreground">
                    by {person(shift.endedBy)}
                  </span>
                ) : null}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {money(shift.openingCountedMinor ?? shift.openingFloatMinor)}
                {shift.openingVarianceMinor ? (
                  <span className="block text-xs">
                    <Variance minor={shift.openingVarianceMinor} currency={currency} /> on the float
                  </span>
                ) : null}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {uncounted(shift) ? '—' : money(shift.cashSalesMinor)}
                <span className="block text-xs text-muted-foreground">
                  card {money(shift.cardSalesMinor)}
                  {shift.transferSalesMinor ? ` · transfer ${money(shift.transferSalesMinor)}` : ''}
                  {shift.cashExpensesMinor ? ` · paid out ${money(shift.cashExpensesMinor)}` : ''}
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {uncounted(shift) ? (
                  <span className="text-xs text-muted-foreground">After the count</span>
                ) : (
                  money(shift.expectedCashMinor)
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {money(shift.countedCashMinor)}
                {shift.closedBy && shift.closedBy !== shift.openedBy ? (
                  <span className="block text-xs text-muted-foreground">
                    by {person(shift.closedBy)}
                  </span>
                ) : null}
              </TableCell>
              <TableCell className="text-right">
                <Variance minor={shift.varianceMinor} currency={currency} />
              </TableCell>
              <TableCell className="text-right text-sm tabular-nums">
                {shift.countedBandsLeft === null ? (
                  '—'
                ) : (
                  <>
                    {shift.countedBandsLeft} / {Math.max(0, shift.expectedBandsLeft)}
                    {shift.bandsVariance ? (
                      <span
                        className={`block text-xs ${shift.bandsVariance < 0 ? 'text-destructive' : 'text-amber-600'}`}
                      >
                        {shift.bandsVariance > 0 ? '+' : ''}
                        {shift.bandsVariance}
                      </span>
                    ) : null}
                    {shift.bands?.some((b) => b.counted !== null) ? (
                      <span className="block text-xs text-muted-foreground">
                        {shift.bands
                          .filter((b) => b.counted !== null)
                          .map(
                            (b) =>
                              `${b.name} ${b.counted}/${Math.max(0, b.expectedLeft)}${b.variance ? ` (${b.variance > 0 ? '+' : ''}${b.variance})` : ''}`,
                          )
                          .join(' · ')}
                      </span>
                    ) : null}
                  </>
                )}
              </TableCell>
              <TableCell>
                <Badge variant={needsAction(shift) ? 'default' : 'outline'}>
                  {STATUS[shift.status]}
                </Badge>
                {shift.review ? (
                  <span className="block text-xs text-muted-foreground">
                    by {person(shift.review.by)}
                  </span>
                ) : null}
              </TableCell>
              {canReview ? (
                <TableCell>
                  {shift.status === 'reviewed' ? null : (
                    <CashUpButton
                      shift={shift}
                      cashier={person(shift.openedBy)}
                      currency={currency}
                    />
                  )}
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

/**
 * Counting a cashier's tray, then signing off the cash-up, in one dialog: it stays open
 * when the count comes back, showing what was expected and the difference.
 */
function CashUpButton({
  shift,
  cashier,
  currency,
}: {
  shift: Shift;
  cashier: string;
  currency: string;
}) {
  const [open, setOpen] = useState(false);
  const toCount = uncounted(shift);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={needsAction(shift) ? 'default' : 'outline'}>
          {toCount ? 'Count' : 'Review'}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        {toCount ? (
          <CountForm shift={shift} cashier={cashier} currency={currency} />
        ) : (
          <ReviewForm
            shift={shift}
            cashier={cashier}
            currency={currency}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The tray's count, blind: nothing expected shows until it is saved. */
function CountForm({
  shift,
  cashier,
  currency,
}: {
  shift: Shift;
  cashier: string;
  currency: string;
}) {
  const [cash, setCash] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const counted = cash.trim() ? parseMoney(cash, currency) : null;
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          Count {cashier}’s tray · {shift.gateName}
        </DialogTitle>
        <DialogDescription>
          Count all the cash in the tray with {cashier}, the float included. What was expected shows
          once you save the count.
        </DialogDescription>
      </DialogHeader>
      {shift.status === 'open' ? (
        <p className="rounded-lg bg-muted p-3 text-sm">
          {cashier} has not ended this shift. Counting it ends it now: their till stops selling into
          it.
        </p>
      ) : null}
      <form
        id={`count-${shift.id}`}
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (counted === null) return;
          const note = String(new FormData(event.currentTarget).get('note') ?? '');
          startTransition(async () => {
            setError(null);
            const result = await countShift(shift.eventId, shift.id, counted, note);
            if (!result.ok) setError(result.message ?? 'Could not save.');
          });
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`counted-${shift.id}`}>Counted cash ({currency})</Label>
          <Input
            id={`counted-${shift.id}`}
            inputMode="decimal"
            autoFocus
            className="h-12 text-lg md:text-lg"
            value={cash}
            aria-invalid={cash.trim() !== '' && counted === null ? true : undefined}
            onChange={(event) => setCash(event.target.value)}
          />
        </div>
        <Textarea name="note" placeholder="Note (optional)" maxLength={500} rows={2} />
      </form>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="submit" form={`count-${shift.id}`} disabled={pending || counted === null}>
          Save count
        </Button>
      </DialogFooter>
    </>
  );
}

/** The counted cash-up, and signing it off. */
function ReviewForm({
  shift,
  cashier,
  currency,
  onDone,
}: {
  shift: Shift;
  cashier: string;
  currency: string;
  onDone: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const money = (minor: number) => formatMoney(minor, currency);
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          Cash-up · {cashier} · {shift.gateName}
        </DialogTitle>
        <DialogDescription>
          Expected {money(shift.expectedCashMinor)}, counted {money(shift.countedCashMinor ?? 0)}.
          Variance <Variance minor={shift.varianceMinor} currency={currency} />.
        </DialogDescription>
      </DialogHeader>
      <dl className="grid grid-cols-2 gap-1 text-sm">
        <dt className="text-muted-foreground">Cash at opening</dt>
        <dd className="text-right tabular-nums">
          {money(shift.openingCountedMinor ?? shift.openingFloatMinor)}
        </dd>
        <dt className="text-muted-foreground">Cash sales</dt>
        <dd className="text-right tabular-nums">{money(shift.cashSalesMinor)}</dd>
        <dt className="text-muted-foreground">Cash paid out (expenses)</dt>
        <dd className="text-right tabular-nums">−{money(shift.cashExpensesMinor ?? 0)}</dd>
        <dt className="text-muted-foreground">Card (not in the tray)</dt>
        <dd className="text-right tabular-nums">{money(shift.cardSalesMinor)}</dd>
        <dt className="text-muted-foreground">Bank transfer (not in the tray)</dt>
        <dd className="text-right tabular-nums">{money(shift.transferSalesMinor)}</dd>
      </dl>
      {shift.openingVarianceMinor ? (
        <p className="text-sm">
          Opened with {money(shift.openingCountedMinor ?? 0)}, not the{' '}
          {money(shift.openingFloatMinor)} float
          {shift.openNote ? `: “${shift.openNote}”` : '.'}
        </p>
      ) : null}
      {shift.closeNote ? <p className="text-sm">Note at the count: “{shift.closeNote}”</p> : null}
      <form
        id={`review-${shift.id}`}
        onSubmit={(event) => {
          event.preventDefault();
          const note = String(new FormData(event.currentTarget).get('note') ?? '');
          startTransition(async () => {
            setError(null);
            const result = await reviewShift(shift.eventId, shift.id, note);
            if (result.ok) onDone();
            else setError(result.message ?? 'Could not save.');
          });
        }}
      >
        <Textarea
          name="note"
          placeholder="Note (optional), for example how the variance was explained"
          maxLength={500}
          rows={3}
        />
      </form>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <DialogFooter>
        <Button variant="outline" disabled={pending} onClick={onDone}>
          Later
        </Button>
        <Button type="submit" form={`review-${shift.id}`} disabled={pending}>
          Sign off
        </Button>
      </DialogFooter>
    </>
  );
}
