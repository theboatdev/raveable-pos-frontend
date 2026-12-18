'use client';

import { useClerk } from '@clerk/nextjs';
import { cn } from 'cn';
import { LayoutDashboard, LogOut, Printer } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatMoney, parseMoney } from '@/lib/format';
import type { CashUpSummary } from '@/lib/pos/types';
import { usePos } from './pos-provider';

/*
 * One tray per cashier (backend ADR-0014). Each person opens their own drawer by counting
 * the float in their tray, sells into it, and taps End shift: it stops at once, so the
 * next cashier can sign in on this browser and put their tray in. The tray is counted
 * next, blind: here, or by a manager on Shifts & cash-up from their phone.
 */

const timeOf = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone }).format(new Date(iso));

/**
 * Before selling: open your own drawer by counting the cash in your tray. If it is not
 * the float the Owner set, say why; the manager sees the difference on the cash-up.
 * Needs a connection.
 */
export function OpenShift() {
  const { controller, state } = usePos();
  const session = state.session!;
  const { currency } = session.organisation;
  const money = (minor: number) => formatMoney(minor, currency);
  const float = session.pos.openingFloatMinor;
  const [cash, setCash] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const counted = cash.trim() ? parseMoney(cash, currency) : null;
  const difference = counted === null ? 0 : counted - float;
  const ready = counted !== null && (difference === 0 || note.trim().length > 0);
  const others = session.gateDrawersOpen ?? 0;

  return (
    <div className="flex flex-1 justify-center overflow-y-auto p-4">
      <Card className="my-auto h-fit w-full max-w-md">
        <CardHeader>
          <CardTitle>Open your cash drawer</CardTitle>
          <CardDescription>
            Put your tray in and count the cash in it before your first sale. Only your sales go
            into it; at the end of your shift it is counted on its own.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-2 gap-1 text-sm">
            <dt className="text-muted-foreground">Float set by the Owner</dt>
            <dd className="text-right tabular-nums">{money(float)}</dd>
            <dt className="text-muted-foreground">Bands at {session.gate.name}</dt>
            <dd className="text-right tabular-nums">
              {session.pos.bandsLeft} of {session.pos.bandsIssued} left
            </dd>
            {others > 0 ? (
              <>
                <dt className="text-muted-foreground">Others selling here</dt>
                <dd className="text-right tabular-nums">{others}</dd>
              </>
            ) : null}
          </dl>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="opening-cash" className="text-sm font-semibold">
              Cash in your tray ({currency})
            </Label>
            <Input
              id="opening-cash"
              inputMode="decimal"
              placeholder="Count and enter the total"
              className="h-14 text-xl md:text-xl"
              value={cash}
              aria-invalid={cash.trim() !== '' && counted === null ? true : undefined}
              onChange={(event) => setCash(event.target.value)}
            />
          </div>
          {counted !== null && difference !== 0 ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-medium" role="status">
                <span className={difference < 0 ? 'text-destructive' : 'text-amber-600'}>
                  {money(Math.abs(difference))} {difference < 0 ? 'short of' : 'more than'}
                </span>{' '}
                the float. The manager sees this on the cash-up.
              </p>
              <Label htmlFor="opening-note">What is different?</Label>
              <Textarea
                id="opening-note"
                rows={2}
                maxLength={500}
                placeholder="For example: no coins, one note missing"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
          ) : null}
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <Button
            size="lg"
            className="h-12"
            disabled={pending || !ready}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const result = await controller.openShift(
                  counted!,
                  difference === 0 ? '' : note.trim(),
                );
                if (!result.ok) setError(result.message);
              });
            }}
          >
            Open drawer
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * The End shift tab: ending your drawer (no count), then counting it or signing out for
 * the next cashier.
 */
export function EndShift({
  onSell,
  onCounted,
}: {
  onSell: () => void;
  onCounted: (report: CashUpSummary) => void;
}) {
  const { state } = usePos();
  if (state.shift) return <EndShiftForm onCounted={onCounted} />;
  if (state.ended) return <ShiftEnded onCounted={onCounted} />;
  return (
    <div className="flex flex-1 justify-center overflow-y-auto p-4">
      <Card className="my-auto h-fit w-full max-w-md">
        <CardHeader>
          <CardTitle>No drawer is open</CardTitle>
          <CardDescription>
            You have no drawer open at {state.session!.gate.name}. Open yours on Sell to start a
            shift.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={onSell}>Go to Sell</Button>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * End shift, in one go (BANDS.md in the folder that holds the three apps):
 * 1. count the wristbands left of each ticket type,
 * 2. count the cash in the tray,
 * then the drawer ends and is counted together, and the tray report shows. Both counts are
 * blind: what was expected shows only on the report. Works offline (through the outbox).
 */
function EndShiftForm({ onCounted }: { onCounted: (report: CashUpSummary) => void }) {
  const { controller, state } = usePos();
  const session = state.session!;
  const shift = state.shift!;
  const { currency, timezone } = session.organisation;
  const types = session.ticketTypes;
  const [step, setStep] = useState<'bands' | 'cash'>('bands');
  const [bands, setBands] = useState<Record<string, string>>({});
  const [cash, setCash] = useState('');
  const [note, setNote] = useState('');
  const [pending, startTransition] = useTransition();
  const whole = (value: string | undefined) =>
    value !== undefined && /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;
  const allBandsCounted = types.every((type) => whole(bands[type.id]) !== null);
  const counted = cash.trim() ? parseMoney(cash, currency) : null;
  const unsynced = state.outbox.filter(
    (e) => e.kind !== 'shift.end' && e.kind !== 'shift.close' && !e.error,
  ).length;

  const finish = () =>
    startTransition(async () => {
      await controller.endShift(
        types.map((type) => ({ ticketTypeId: type.id, counted: whole(bands[type.id])! })),
      );
      const report = await controller.countTray(counted!, note.trim());
      if (report) onCounted(report);
    });

  return (
    <div className="flex flex-1 justify-center overflow-y-auto p-4">
      <Card className="my-auto h-fit w-full max-w-md">
        <CardHeader>
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Step {step === 'bands' ? 1 : 2} of 2
          </p>
          <CardTitle>
            {step === 'bands' ? 'Count the wristbands left' : 'Count your tray'} ·{' '}
            {session.gate.name}
          </CardTitle>
          <CardDescription>
            Drawer opened {timeOf(shift.openedAt, timezone)} · {shift.orderCount}{' '}
            {shift.orderCount === 1 ? 'sale' : 'sales'} · {shift.ticketCount} tickets.{' '}
            {step === 'bands'
              ? 'Count the unused bands of each ticket type at the gate.'
              : 'Count all the cash in your tray, the float included. Card and bank transfer payments are not in it, and cash paid out as expenses has already left it.'}{' '}
            What was expected shows on the report afterwards.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {step === 'bands' ? (
            <>
              {types.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  This gate has no ticket types allocated, so there are no bands to count.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {types.map((type, index) => (
                    <div key={type.id} className="grid grid-cols-[1fr_8rem] items-center gap-3">
                      <Label htmlFor={`bands-${type.id}`} className="text-base">
                        {type.name}
                      </Label>
                      <Input
                        id={`bands-${type.id}`}
                        inputMode="numeric"
                        placeholder="Bands left"
                        className="h-12 text-right text-lg md:text-lg"
                        autoFocus={index === 0}
                        value={bands[type.id] ?? ''}
                        aria-invalid={
                          (bands[type.id] ?? '').trim() !== '' && whole(bands[type.id]) === null
                            ? true
                            : undefined
                        }
                        onChange={(event) =>
                          setBands((current) => ({ ...current, [type.id]: event.target.value }))
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
              {unsynced > 0 ? (
                <p className="text-sm text-muted-foreground">
                  {unsynced} {unsynced === 1 ? 'sale' : 'sales'} on this till have not synced yet;
                  they stay in your drawer.
                </p>
              ) : null}
              <Button
                size="lg"
                className="h-12"
                disabled={!allBandsCounted}
                onClick={() => setStep('cash')}
              >
                Next: count the cash
              </Button>
              <p className="text-xs text-muted-foreground">
                Your drawer keeps selling until you finish the cash count.
              </p>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="counted-cash" className="text-sm font-semibold">
                  Counted cash ({currency})
                </Label>
                <Input
                  id="counted-cash"
                  inputMode="decimal"
                  placeholder="Count and enter the total"
                  className="h-14 text-xl md:text-xl"
                  autoFocus
                  value={cash}
                  aria-invalid={cash.trim() !== '' && counted === null ? true : undefined}
                  onChange={(event) => setCash(event.target.value)}
                />
              </div>
              <Textarea
                placeholder="Note for the manager (optional)"
                maxLength={500}
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <Button
                size="lg"
                className="h-14 text-base"
                disabled={pending || counted === null}
                onClick={finish}
              >
                End shift and print report
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => setStep('bands')}>
                Back to the bands
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** Owners also run the organisation: once their shift is over, a way back to it. */
function BackToDashboard() {
  const { state } = usePos();
  if (state.session?.user.role !== 'owner') return null;
  return (
    <Button asChild variant="outline" size="lg">
      <Link href="/dashboard">
        <LayoutDashboard />
        Back to the dashboard
      </Link>
    </Button>
  );
}

/** How long the till waits on Clerk's sign-out before it stops waiting. */
const SIGN_OUT_TIMEOUT_MS = 10_000;

/**
 * Signs out so the next cashier can sign in on this browser, and come back to this
 * gate's till. Anything not synced yet stays on the till and syncs with their sign-in.
 *
 * Clerk's signOut() resolves only once the session is ended and the router has moved to
 * sign-in; on a poor connection either can hang. So it gets a time limit: if the session
 * did end, go to sign-in with a full page load; if it did not, say so and allow a retry.
 */
function SignOut({ variant = 'outline' }: { variant?: 'outline' | 'default' }) {
  const clerk = useClerk();
  const { controller } = usePos();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button
        variant={variant}
        size="lg"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const back = encodeURIComponent(`/pos/${controller.gateId}`);
            const signInUrl = `/sign-in?redirect_url=${back}`;
            let timer: ReturnType<typeof setTimeout> | undefined;
            const outcome = await Promise.race([
              clerk.signOut({ redirectUrl: signInUrl }).then(() => 'done' as const),
              new Promise<'timeout'>((resolve) => {
                timer = setTimeout(() => resolve('timeout'), SIGN_OUT_TIMEOUT_MS);
              }),
            ]).catch(() => 'failed' as const);
            clearTimeout(timer);

            if (clerk.loaded && !clerk.session) {
              // Signed out. If Clerk did not get us to sign-in, a full page load will: the
              // client router is what may be stuck, so router.push() could hang the same way.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              if (outcome !== 'done') window.location.assign(signInUrl);
              return;
            }
            setError('Signing out did not finish. Check the connection and try again.');
          });
        }}
      >
        <LogOut />
        Sign out for the next cashier
      </Button>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}

/**
 * Your shift has ended and your tray waits to be counted: count it here now, or sign
 * out and count it with the manager, who enters it on Shifts & cash-up. You cannot open
 * another drawer at this gate until it is counted.
 */
export function ShiftEnded({ onCounted }: { onCounted: (report: CashUpSummary) => void }) {
  const { controller, state } = usePos();
  const session = state.session!;
  const ended = state.ended!;
  const { currency, timezone } = session.organisation;
  const [counting, setCounting] = useState(false);
  const [cash, setCash] = useState('');
  const [note, setNote] = useState('');
  const [pending, startTransition] = useTransition();
  const counted = cash.trim() ? parseMoney(cash, currency) : null;
  const unsent = state.outbox.filter((e) => !e.error).length;

  if (!counting) {
    return (
      <div className="flex flex-1 justify-center overflow-y-auto p-4">
        <Card className="my-auto h-fit w-full max-w-md">
          <CardHeader>
            <CardTitle>Your shift has ended</CardTitle>
            <CardDescription>
              Ended at {timeOf(ended.endedAt ?? new Date().toISOString(), timezone)} ·{' '}
              {ended.orderCount} {ended.orderCount === 1 ? 'sale' : 'sales'}. Take your tray to the
              manager to count it; they enter it on Shifts &amp; cash-up. Or count it here now. You
              can open another drawer here once it is counted.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button size="lg" onClick={() => setCounting(true)}>
              Count my tray here
            </Button>
            <BackToDashboard />
            <SignOut />
            {unsent > 0 ? (
              <p className="text-sm text-muted-foreground">
                {unsent} {unsent === 1 ? 'thing' : 'things'} on this till{' '}
                {unsent === 1 ? 'has' : 'have'} not synced yet. They stay here and sync when the
                next person signs in.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-1 justify-center overflow-y-auto p-4">
      <Card className="my-auto h-fit w-full max-w-md">
        <CardHeader>
          <CardTitle>Count your tray</CardTitle>
          <CardDescription>
            Count all the cash in your tray, the float included. Card and bank transfer payments are
            not in it, and cash you paid out as expenses has already left it. What was expected, and
            any difference, shows once you have entered your count.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="counted-cash" className="text-sm font-semibold">
              Counted cash ({currency})
            </Label>
            <Input
              id="counted-cash"
              inputMode="decimal"
              placeholder="Count and enter the total"
              className="h-14 text-xl md:text-xl"
              autoFocus
              value={cash}
              aria-invalid={cash.trim() !== '' && counted === null ? true : undefined}
              onChange={(event) => setCash(event.target.value)}
            />
          </div>
          <Textarea
            placeholder="Note for the manager (optional)"
            maxLength={500}
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <Button
            size="lg"
            className="h-14 text-base"
            disabled={pending || counted === null}
            onClick={() =>
              startTransition(async () => {
                const report = await controller.countTray(counted!, note.trim());
                if (report) onCounted(report);
              })
            }
          >
            Save count and print report
          </Button>
          <Button variant="ghost" disabled={pending} onClick={() => setCounting(false)}>
            Back
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

/** The counted tray's report, printed at once: then sign out for the next cashier. */
export function TrayReport({ report, onDone }: { report: CashUpSummary; onDone: () => void }) {
  const { state } = usePos();
  const session = state.session!;
  const { currency, timezone } = session.organisation;

  useEffect(() => {
    const frame = requestAnimationFrame(() => window.print());
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="flex flex-1 justify-center overflow-y-auto p-4 md:p-6">
      <Card className="h-fit w-full max-w-lg">
        <CardHeader>
          <CardTitle>Tray counted · {session.gate.name}</CardTitle>
          <CardDescription>
            A manager reviews the cash-up on the event’s Shifts &amp; cash-up page. These are the
            till’s figures; Raveable confirms them when the count syncs.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <CashUp summary={report} currency={currency} timezone={timezone} />
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="outline" size="lg" onClick={() => window.print()}>
              <Printer />
              Print report
            </Button>
            <SignOut variant="default" />
            <BackToDashboard />
            <Button variant="ghost" size="lg" onClick={onDone}>
              Done
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Difference({ value, children }: { value: number; children: React.ReactNode }) {
  return (
    <dd
      className={cn(
        'text-right font-medium tabular-nums',
        value < 0 ? 'text-destructive' : value > 0 ? 'text-amber-600' : '',
      )}
    >
      {value > 0 ? '+' : value < 0 ? '−' : ''}
      {children}
    </dd>
  );
}

/** The counted tray's report, on screen and printed: the figures, then the sales. */
function CashUp({
  summary: cashUp,
  currency,
  timezone,
}: {
  summary: CashUpSummary;
  currency: string;
  timezone: string;
}) {
  const money = (minor: number) => formatMoney(minor, currency);
  const { summary } = cashUp;
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-1 text-sm">
        <dt className="text-muted-foreground">Opened</dt>
        <dd className="text-right tabular-nums">{timeOf(cashUp.openedAt, timezone)}</dd>
        <dt className="text-muted-foreground">Sales</dt>
        <dd className="text-right tabular-nums">
          {cashUp.orderCount} · {cashUp.ticketCount} tickets
        </dd>
        <dt className="text-muted-foreground">Cash at opening</dt>
        <dd className="text-right tabular-nums">
          {money(cashUp.openingCountedMinor ?? cashUp.openingFloatMinor)}
        </dd>
        <dt className="text-muted-foreground">Cash sales</dt>
        <dd className="text-right tabular-nums">{money(cashUp.cashSalesMinor)}</dd>
        <dt className="text-muted-foreground">Cash voided or refunded</dt>
        <dd className="text-right tabular-nums">{money(summary.cashReversedMinor ?? 0)}</dd>
        <dt className="text-muted-foreground">Cash paid out (expenses)</dt>
        <dd className="text-right tabular-nums">{money(cashUp.cashExpensesMinor ?? 0)}</dd>
        <dt className="text-muted-foreground">Card (not in the tray)</dt>
        <dd className="text-right tabular-nums">{money(cashUp.cardSalesMinor)}</dd>
        <dt className="text-muted-foreground">Bank transfer (not in the tray)</dt>
        <dd className="text-right tabular-nums">{money(cashUp.transferSalesMinor ?? 0)}</dd>
        <dt className="font-medium">Expected cash</dt>
        <dd className="text-right font-medium tabular-nums">{money(cashUp.expectedCashMinor)}</dd>
        <dt className="text-muted-foreground">Counted cash</dt>
        <dd className="text-right tabular-nums">{money(cashUp.countedCashMinor)}</dd>
        <dt className="font-medium">Cash difference</dt>
        <Difference value={cashUp.varianceMinor}>
          {money(Math.abs(cashUp.varianceMinor))}
        </Difference>
        {cashUp.countedBandsLeft !== null && cashUp.bandsVariance !== null ? (
          <>
            <dt className="text-muted-foreground">Expected bands left at the gate</dt>
            <dd className="text-right tabular-nums">{Math.max(0, cashUp.expectedBandsLeft)}</dd>
            <dt className="text-muted-foreground">Counted bands</dt>
            <dd className="text-right tabular-nums">{cashUp.countedBandsLeft}</dd>
            <dt className="font-medium">Bands difference</dt>
            <Difference value={cashUp.bandsVariance}>{Math.abs(cashUp.bandsVariance)}</Difference>
          </>
        ) : null}
      </dl>

      {cashUp.bandsByType?.length ? (
        <div className="overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Bands</th>
                <th className="px-4 py-2 text-right font-medium">Expected</th>
                <th className="px-4 py-2 text-right font-medium">Counted</th>
                <th className="px-4 py-2 text-right font-medium">Difference</th>
              </tr>
            </thead>
            <tbody>
              {cashUp.bandsByType.map((row) => (
                <tr key={row.name} className="border-t">
                  <td className="px-4 py-2">{row.name}</td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {Math.max(0, row.expectedLeft)}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{row.counted}</td>
                  <td
                    className={`px-4 py-2 text-right tabular-nums ${row.variance < 0 ? 'text-destructive' : ''}`}
                  >
                    {row.variance > 0 ? `+${row.variance}` : row.variance}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2 font-medium">Ticket type</th>
              <th className="px-4 py-2 text-right font-medium">Tickets</th>
              <th className="px-4 py-2 text-right font-medium">Gross</th>
            </tr>
          </thead>
          <tbody>
            {summary.byTicketType.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-3 text-muted-foreground">
                  No synced sales in this drawer.
                </td>
              </tr>
            ) : (
              summary.byTicketType.map((row) => (
                <tr key={row.ticketTypeId} className="border-t">
                  <td className="px-4 py-2">{row.name}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{row.tickets}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{money(row.grossMinor)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <dl className="grid grid-cols-2 gap-1 text-sm">
        <dt className="text-muted-foreground">Discounts given</dt>
        <dd className="text-right tabular-nums">{money(summary.discountMinor)}</dd>
        <dt className="text-muted-foreground">Voided</dt>
        <dd className="text-right tabular-nums">
          {summary.reversed.voided?.orderCount ?? 0} ·{' '}
          {money(summary.reversed.voided?.amountMinor ?? 0)}
        </dd>
        <dt className="text-muted-foreground">Refunded</dt>
        <dd className="text-right tabular-nums">
          {summary.reversed.refunded?.orderCount ?? 0} ·{' '}
          {money(summary.reversed.refunded?.amountMinor ?? 0)}
        </dd>
        {summary.reversed.partiallyRefunded ? (
          <>
            <dt className="text-muted-foreground">Partly refunded</dt>
            <dd className="text-right tabular-nums">
              {summary.reversed.partiallyRefunded.orderCount} ·{' '}
              {money(summary.reversed.partiallyRefunded.amountMinor)}
            </dd>
          </>
        ) : null}
        <dt className="text-muted-foreground">Sold offline</dt>
        <dd className="text-right tabular-nums">{summary.offlineCount}</dd>
      </dl>
    </div>
  );
}
