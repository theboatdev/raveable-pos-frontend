import Link from 'next/link';
import { Suspense } from 'react';
import { OrdersTable } from '@/components/events/orders-table';
import { NoAccess } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getEventContext, getMembersIfAllowed, getOrders } from '@/lib/api/events';
import { formatMoney } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Orders' };

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'pending_reversal', label: 'Awaiting approval' },
  { key: 'completed', label: 'Completed' },
  { key: 'voided', label: 'Voided' },
  { key: 'refunded', label: 'Refunded' },
  { key: 'partially_refunded', label: 'Partly refunded' },
] as const;

export default function Page({ params, searchParams }: PageProps<'/events/[eventId]/orders'>) {
  return (
    <PageBody>
      <PageHeader
        title="Orders"
        description="Sales at this event's gates. Voids and refunds asked for by cashiers wait here for an Owner or Event Manager."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Orders params={params} searchParams={searchParams} />
      </Suspense>
    </PageBody>
  );
}

async function Orders({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: PageProps<'/events/[eventId]/orders'>['searchParams'];
}) {
  const [{ eventId }, query] = await Promise.all([params, searchParams]);
  const status = FILTERS.find((filter) => filter.key && filter.key === query.status)?.key ?? '';
  const { me, event, timezone, currency } = await getEventContext(eventId);
  if (!can(me, 'events.manage')) return <NoAccess />;
  const [orders, members] = await Promise.all([getOrders(event.id, status), getMembersIfAllowed()]);
  const names = Object.fromEntries(members.map((member) => [member.userId, member.name]));
  const completed = orders.filter((order) => order.status === 'completed');
  // Net of partial refunds (PARTIAL_REFUNDS.md).
  const takings = completed.reduce(
    (sum, order) => sum + order.totalMinor - (order.refundedMinor ?? 0),
    0,
  );

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Filter orders" className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Button
            key={filter.label}
            asChild
            size="sm"
            variant={filter.key === status ? 'secondary' : 'ghost'}
          >
            <Link
              href={
                filter.key
                  ? `/events/${event.id}/orders?status=${filter.key}`
                  : `/events/${event.id}/orders`
              }
              aria-current={filter.key === status ? 'page' : undefined}
            >
              {filter.label}
            </Link>
          </Button>
        ))}
      </nav>
      {status === '' || status === 'completed' || status === 'partially_refunded' ? (
        <p className="text-sm text-muted-foreground">
          {completed.length} completed {completed.length === 1 ? 'order' : 'orders'} ·{' '}
          {formatMoney(takings, currency)}
          {orders.length >= 200 ? ' (latest 200 shown)' : ''}
        </p>
      ) : null}
      <OrdersTable orders={orders} names={names} timezone={timezone} />
    </div>
  );
}
