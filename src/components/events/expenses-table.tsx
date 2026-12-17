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
import { voidExpense } from '@/lib/actions/expenses';
import type { Expense } from '@/lib/api/types';
import { EXPENSE_CATEGORY_LABEL } from '@/lib/expenses';
import { formatDateTime, formatMoney } from '@/lib/format';

/**
 * The event's expenses: cash paid out of drawers at the till (EXPENSES.md). Voided ones
 * stay listed, struck through; they no longer count.
 */
export function ExpensesTable({
  expenses,
  names,
  timezone,
}: {
  expenses: Expense[];
  names: Record<string, string>;
  timezone: string;
}) {
  const [voiding, setVoiding] = useState<Expense | null>(null);
  const name = (userId: string) => names[userId] ?? 'Former member';

  if (expenses.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No expenses yet. Cashiers record them on the POS, in the Expenses tab.
      </p>
    );
  }
  return (
    <>
      {/* Phones and tablets: one card per expense, amount and Void in view. */}
      <ul className="flex flex-col gap-2 lg:hidden">
        {expenses.map((expense) => {
          const voided = expense.status === 'voided';
          return (
            <li
              key={expense.id}
              className={`flex flex-col gap-1 rounded-xl border bg-card p-3 text-sm ${voided ? 'opacity-60' : ''}`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-medium">{expense.paidTo}</span>
                <span
                  className={`shrink-0 tabular-nums ${voided ? 'line-through' : 'font-semibold'}`}
                >
                  {formatMoney(expense.amountMinor, expense.currency)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {formatDateTime(expense.spentAt, timezone)} ·{' '}
                {EXPENSE_CATEGORY_LABEL[expense.category]}
              </p>
              <p className="text-xs text-muted-foreground">
                {expense.gateName} · drawer of {name(expense.recordedBy)} · approved by{' '}
                {name(expense.approvedBy)}
              </p>
              {expense.note ? <p className="text-xs">{expense.note}</p> : null}
              {expense.void ? (
                <p className="text-xs text-muted-foreground">
                  Voided by {name(expense.void.by)}: {expense.void.reason}
                </p>
              ) : null}
              <div className="mt-1">
                {voided ? (
                  <Badge variant="outline">Voided</Badge>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setVoiding(expense)}>
                    Void
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Table className="hidden lg:table">
        <TableHeader>
          <TableRow>
            <TableHead>Paid</TableHead>
            <TableHead>Paid to</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Gate · drawer of</TableHead>
            <TableHead>Approved by</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {expenses.map((expense) => {
            const voided = expense.status === 'voided';
            return (
              <TableRow key={expense.id} className={voided ? 'opacity-60' : undefined}>
                <TableCell className="text-sm">
                  {formatDateTime(expense.spentAt, timezone)}
                </TableCell>
                <TableCell>
                  {expense.paidTo}
                  {expense.note ? (
                    <span className="block text-xs text-muted-foreground">{expense.note}</span>
                  ) : null}
                  {expense.void ? (
                    <span className="block text-xs text-muted-foreground">
                      Voided by {name(expense.void.by)}: {expense.void.reason}
                    </span>
                  ) : null}
                </TableCell>
                <TableCell className="text-sm">
                  {EXPENSE_CATEGORY_LABEL[expense.category]}
                </TableCell>
                <TableCell className="text-sm">
                  {expense.gateName} · {name(expense.recordedBy)}
                </TableCell>
                <TableCell className="text-sm">{name(expense.approvedBy)}</TableCell>
                <TableCell
                  className={`text-right tabular-nums ${voided ? 'line-through' : 'font-medium'}`}
                >
                  {formatMoney(expense.amountMinor, expense.currency)}
                </TableCell>
                <TableCell className="text-right">
                  {voided ? (
                    <Badge variant="outline">Voided</Badge>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setVoiding(expense)}>
                      Void
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <Dialog open={voiding !== null} onOpenChange={(open) => (open ? null : setVoiding(null))}>
        <DialogContent className="sm:max-w-md">
          {voiding ? <VoidForm expense={voiding} onClose={() => setVoiding(null)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function VoidForm({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(async () => {
          setError(null);
          const result = await voidExpense(
            expense.eventId,
            expense.id,
            String(form.get('reason') ?? '').trim(),
            String(form.get('pin') ?? ''),
          );
          if (result.ok) onClose();
          else setError(result.message ?? 'Something went wrong.');
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>Void this expense?</DialogTitle>
        <DialogDescription>
          {formatMoney(expense.amountMinor, expense.currency)} to {expense.paidTo}. It stops
          counting, so the drawer it came from expects that cash again, even if the drawer was
          already counted. Use it for an expense entered by mistake.
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="expense-void-reason">Reason</Label>
        <Textarea
          id="expense-void-reason"
          name="reason"
          required
          minLength={3}
          maxLength={300}
          rows={2}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="expense-void-pin">Your PIN</Label>
        <Input
          id="expense-void-pin"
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
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" disabled={pending}>
          Void expense
        </Button>
      </DialogFooter>
    </form>
  );
}
