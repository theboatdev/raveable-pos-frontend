import { Suspense } from 'react';
import { ExpensesTable } from '@/components/events/expenses-table';
import { NoAccess } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { getEventContext, getMembersIfAllowed } from '@/lib/api/events';
import { api } from '@/lib/api/server';
import type { Expense, ExpenseTotals } from '@/lib/api/types';
import { EXPENSE_CATEGORY_LABEL } from '@/lib/expenses';
import { formatMoney } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Expenses' };

export default function Page({ params }: PageProps<'/events/[eventId]/expenses'>) {
  return (
    <PageBody>
      <PageHeader
        title="Expenses"
        description="Cash paid out of the gates' drawers, recorded on the POS and approved with a manager's PIN. Expenses are not sales: revenue and tax stay the same, and each one lowers the cash its drawer should hold."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Expenses params={params} />
      </Suspense>
    </PageBody>
  );
}

async function Expenses({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { me, event, currency, timezone } = await getEventContext(eventId);
  if (!can(me, 'events.manage')) return <NoAccess />;
  const [{ expenses, totals }, members] = await Promise.all([
    api<{ expenses: Expense[]; totals: ExpenseTotals }>(`/v1/events/${event.id}/expenses`),
    getMembersIfAllowed(),
  ]);
  const names = Object.fromEntries(members.map((m) => [m.userId, m.name]));
  const money = (minor: number) => formatMoney(minor, currency);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {totals.count} {totals.count === 1 ? 'expense' : 'expenses'} · {money(totals.amountMinor)}
        {totals.byCategory.length > 0
          ? ` · ${totals.byCategory
              .map((row) => `${EXPENSE_CATEGORY_LABEL[row.category]} ${money(row.amountMinor)}`)
              .join(', ')}`
          : ''}
        {expenses.length >= 200 ? ' (latest 200 shown)' : ''}
      </p>
      <ExpensesTable expenses={expenses} names={names} timezone={timezone} />
    </div>
  );
}
