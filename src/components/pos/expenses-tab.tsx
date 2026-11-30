'use client';

import { cn } from 'cn';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { Expense, ExpenseCategory } from '@/lib/api/types';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABEL } from '@/lib/expenses';
import { formatMoney, parseMoney } from '@/lib/format';
import type { ExpenseResult } from '@/lib/pos/controller';
import { usePos } from './pos-provider';

type Approver = { userId: string; name: string };

const time = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone }).format(new Date(iso));

/** What went wrong, in words the cashier can act on. */
const failure = (result: Extract<ExpenseResult, { ok: false }>) =>
  result.code === 'WRONG_PIN' && result.attemptsLeft !== undefined
    ? `Wrong PIN. ${result.attemptsLeft} ${result.attemptsLeft === 1 ? 'try' : 'tries'} left before it locks.`
    : result.message;

/**
 * Expenses (EXPENSES.md in the folder that holds the three apps): cash paid out of the
 * signed-in person's drawer (ice, fuel, a runner), confirmed with an Owner's or the
 * event's Event Manager's PIN. It comes off the drawer's expected cash at once and never
 * counts as a sale. Online only.
 */
export function ExpensesTab() {
  const { state, controller } = usePos();
  const session = state.session!;
  const { currency, timezone } = session.organisation;
  const shiftId = state.shift?.id ?? state.ended?.id;
  const [scope, setScope] = useState<'drawer' | 'all'>(shiftId ? 'drawer' : 'all');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [approvers, setApprovers] = useState<Approver[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<Expense | null>(null);
  const [loading, startLoading] = useTransition();
  const effectiveScope = shiftId ? scope : 'all';
  const money = (minor: number) => formatMoney(minor, currency);
  const name = (userId: string) => state.people[userId] ?? 'Someone';

  const load = useCallback(() => {
    startLoading(async () => {
      const result = await controller.fetchExpenses(effectiveScope);
      if (result.ok) {
        setExpenses(result.expenses);
        setApprovers(result.approvers);
        setMessage(null);
      } else setMessage(result.message);
    });
  }, [controller, effectiveScope]);

  useEffect(() => {
    load();
  }, [load, shiftId, state.online]);

  const counted = expenses.filter((e) => e.status === 'recorded');

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 lg:flex-row lg:p-6">
      <div className="flex w-full flex-col gap-4 lg:max-w-md">
        <PayOutForm
          approvers={approvers}
          onDone={(expense) => {
            setNotice(
              `Paid ${money(expense.amountMinor)} to ${expense.paidTo}. Take it out of your drawer.`,
            );
            load();
          }}
        />
        {notice ? (
          <p className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm" role="status">
            {notice}
          </p>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">
            {effectiveScope === 'drawer' ? 'Paid out of your drawer' : 'Paid out at this gate'}
          </h2>
          {shiftId ? (
            <div className="flex gap-1" role="radiogroup" aria-label="Which expenses">
              {(['drawer', 'all'] as const).map((value) => (
                <Button
                  key={value}
                  size="sm"
                  role="radio"
                  aria-checked={scope === value}
                  variant={scope === value ? 'secondary' : 'ghost'}
                  onClick={() => setScope(value)}
                >
                  {value === 'drawer' ? 'Your drawer' : 'Whole gate'}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {counted.length} {counted.length === 1 ? 'expense' : 'expenses'} ·{' '}
          {money(counted.reduce((sum, e) => sum + e.amountMinor, 0))}
          {loading ? ' · Loading…' : ''}
        </p>
        {message ? <p className="text-sm text-destructive">{message}</p> : null}
        {expenses.length === 0 && !message ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No cash paid out yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {expenses.map((expense) => (
              <li
                key={expense.id}
                className={cn(
                  'grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-xl border bg-card px-4 py-3',
                  expense.status === 'voided' && 'opacity-60',
                )}
              >
                <span className="font-medium">
                  {expense.paidTo}{' '}
                  <span className="text-sm font-normal text-muted-foreground">
                    · {EXPENSE_CATEGORY_LABEL[expense.category]}
                  </span>
                </span>
                <span
                  className={cn(
                    'text-right font-semibold tabular-nums',
                    expense.status === 'voided' && 'line-through',
                  )}
                >
                  {money(expense.amountMinor)}
                </span>
                <span className="text-sm text-muted-foreground">
                  {time(expense.spentAt, timezone)} · from {name(expense.recordedBy)}’s drawer,
                  approved by {name(expense.approvedBy)}
                  {expense.note ? ` · ${expense.note}` : ''}
                  {expense.void ? ` · voided: ${expense.void.reason}` : ''}
                </span>
                <span className="flex justify-end">
                  {expense.status === 'voided' ? (
                    <Badge variant="outline">Voided</Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!state.online}
                      onClick={() => {
                        setNotice(null);
                        setVoiding(expense);
                      }}
                    >
                      Void
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <VoidDialog
        expense={voiding}
        approvers={approvers}
        onClose={() => setVoiding(null)}
        onDone={(expense) => {
          setVoiding(null);
          setNotice(`Voided. Put ${money(expense.amountMinor)} back in the drawer it came from.`);
          load();
        }}
      />
    </section>
  );
}

/** The manager confirming: whoever is signed in if they can approve, else picked. */
function useApprover(approvers: Approver[]) {
  const { state } = usePos();
  const me = state.session!.user.userId;
  const [approverId, setApproverId] = useState('');
  const fallback = approvers.some((a) => a.userId === me) ? me : (approvers[0]?.userId ?? '');
  return [approverId || fallback, setApproverId] as const;
}

function ApproverFields({
  idPrefix,
  approvers,
  approverId,
  onApprover,
  pin,
  onPin,
}: {
  idPrefix: string;
  approvers: Approver[];
  approverId: string;
  onApprover: (id: string) => void;
  pin: string;
  onPin: (pin: string) => void;
}) {
  if (approvers.length === 0) {
    return (
      <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
        No Owner or Event Manager of this event has a PIN yet. An Owner sets PINs on Team.
      </p>
    );
  }
  return (
    <div className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-approver`}>Approved by</Label>
        <NativeSelect
          id={`${idPrefix}-approver`}
          className="w-full"
          value={approverId}
          onChange={(event) => onApprover(event.target.value)}
        >
          {approvers.map((a) => (
            <NativeSelectOption key={a.userId} value={a.userId}>
              {a.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-pin`}>Their PIN</Label>
        <Input
          id={`${idPrefix}-pin`}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={8}
          className="text-center tracking-[0.4em]"
          value={pin}
          onChange={(event) => onPin(event.target.value.replace(/\D/g, ''))}
        />
      </div>
    </div>
  );
}

function PayOutForm({
  approvers,
  onDone,
}: {
  approvers: Approver[];
  onDone: (expense: Expense) => void;
}) {
  const { state, controller } = usePos();
  const { currency } = state.session!.organisation;
  const drawer = state.shift;
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('supplies');
  const [paidTo, setPaidTo] = useState('');
  const [note, setNote] = useState('');
  const [approverId, setApproverId] = useApprover(approvers);
  const [pin, setPin] = useState('');
  // One id per expense being entered, so a double tap or a retry saves it once.
  const [clientExpenseId, setClientExpenseId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const amountMinor = parseMoney(amount, currency);
  const holds = drawer?.expectedCashMinor ?? 0;
  const ready =
    !!drawer &&
    state.online &&
    amountMinor !== null &&
    amountMinor > 0 &&
    paidTo.trim().length > 0 &&
    !!approverId &&
    /^\d{4,8}$/.test(pin);

  const submit = () => {
    setError(null);
    if (amountMinor === null || amountMinor <= 0) return setError('Enter the amount paid.');
    if (amountMinor > holds) {
      return setError(`Your drawer should only hold ${formatMoney(holds, currency)}.`);
    }
    startTransition(async () => {
      const result = await controller.recordExpense({
        clientExpenseId,
        amountMinor,
        category,
        paidTo: paidTo.trim(),
        note: note.trim(),
        approverId,
        pin,
      });
      if (!result.ok) {
        setError(failure(result));
        if (result.code === 'WRONG_PIN') setPin('');
        return;
      }
      setAmount('');
      setPaidTo('');
      setNote('');
      setPin('');
      setClientExpenseId(crypto.randomUUID());
      onDone(result.expense);
    });
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-card p-4">
      <div>
        <h2 className="text-lg font-semibold">Pay out cash</h2>
        <p className="text-sm text-muted-foreground">
          {drawer
            ? `From your drawer, which should hold ${formatMoney(holds, currency)}. It is not a sale: revenue stays the same.`
            : 'Open your drawer first: expenses are paid out of it.'}
        </p>
      </div>
      <fieldset disabled={!drawer || !state.online || pending} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="expense-amount">Amount ({currency})</Label>
          <Input
            id="expense-amount"
            inputMode="decimal"
            className="h-12 text-lg md:text-lg"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Category</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Category">
            {EXPENSE_CATEGORIES.map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                role="radio"
                aria-checked={category === value}
                variant={category === value ? 'default' : 'outline'}
                className="rounded-full"
                onClick={() => setCategory(value)}
              >
                {EXPENSE_CATEGORY_LABEL[value]}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="expense-paid-to">Paid to</Label>
          <Input
            id="expense-paid-to"
            maxLength={120}
            placeholder="Who got the money"
            value={paidTo}
            onChange={(event) => setPaidTo(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="expense-note">Note (optional)</Label>
          <Textarea
            id="expense-note"
            rows={2}
            maxLength={300}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <ApproverFields
          idPrefix="expense"
          approvers={approvers}
          approverId={approverId}
          onApprover={setApproverId}
          pin={pin}
          onPin={setPin}
        />
      </fieldset>
      {!state.online ? (
        <p className="text-sm text-muted-foreground">Expenses need a connection.</p>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <Button size="lg" className="h-12" disabled={!ready || pending} onClick={submit}>
        {amountMinor ? `Pay out ${formatMoney(amountMinor, currency)}` : 'Pay out'}
      </Button>
    </div>
  );
}

function VoidDialog({
  expense,
  approvers,
  onClose,
  onDone,
}: {
  expense: Expense | null;
  approvers: Approver[];
  onClose: () => void;
  onDone: (expense: Expense) => void;
}) {
  return (
    <Dialog open={expense !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        {expense ? (
          <VoidForm expense={expense} approvers={approvers} onClose={onClose} onDone={onDone} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function VoidForm({
  expense,
  approvers,
  onClose,
  onDone,
}: {
  expense: Expense;
  approvers: Approver[];
  onClose: () => void;
  onDone: (expense: Expense) => void;
}) {
  const { state, controller } = usePos();
  const { currency } = state.session!.organisation;
  const [reason, setReason] = useState('');
  const [approverId, setApproverId] = useApprover(approvers);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    setError(null);
    if (reason.trim().length < 3) return setError('Give a reason (3 characters or more).');
    startTransition(async () => {
      const result = await controller.voidExpense(expense, {
        reason: reason.trim(),
        approverId,
        pin,
      });
      if (!result.ok) {
        setError(failure(result));
        if (result.code === 'WRONG_PIN') setPin('');
        return;
      }
      onDone(result.expense);
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Void this expense?</DialogTitle>
        <DialogDescription>
          {formatMoney(expense.amountMinor, currency)} to {expense.paidTo}. It stops counting, so
          the drawer it came from expects that cash again. Use it for an expense entered by mistake.
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="expense-void-reason">Reason</Label>
          <Textarea
            id="expense-void-reason"
            rows={2}
            maxLength={300}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
        <ApproverFields
          idPrefix="expense-void"
          approvers={approvers}
          approverId={approverId}
          onApprover={setApproverId}
          pin={pin}
          onPin={setPin}
        />
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          disabled={pending || !approverId || !/^\d{4,8}$/.test(pin)}
          onClick={submit}
        >
          Void expense
        </Button>
      </DialogFooter>
    </>
  );
}
