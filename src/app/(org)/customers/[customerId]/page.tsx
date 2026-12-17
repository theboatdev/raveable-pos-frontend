import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ConsentPanel, CustomerForm } from '@/components/customers/customer-form';
import { Notice } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getMembersIfAllowed } from '@/lib/api/events';
import { ApiError } from '@/lib/api/errors';
import { api, getMe } from '@/lib/api/server';
import type { Customer, CustomerPurchase } from '@/lib/api/types';
import { formatDateTime, formatMoney } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Customer' };

const STATUS = { completed: 'Completed', voided: 'Voided', refunded: 'Refunded' } as const;

export default function Page({ params }: PageProps<'/customers/[customerId]'>) {
  return (
    <Suspense
      fallback={
        <PageBody>
          <Skeleton className="h-96 w-full" />
        </PageBody>
      }
    >
      <CustomerPage params={params} />
    </Suspense>
  );
}

async function CustomerPage({ params }: { params: Promise<{ customerId: string }> }) {
  const [{ customerId }, me] = await Promise.all([params, getMe()]);
  if (!can(me, 'customers.read')) {
    return (
      <PageBody>
        <Notice title="Customers are not shared with Event Managers">
          An Owner can turn this on in Settings.
        </Notice>
      </PageBody>
    );
  }
  let data: {
    customer: Customer;
    history: CustomerPurchase[];
    attended: { eventId: string; eventName: string; firstAt: string }[];
  };
  try {
    data = await api(`/v1/customers/${encodeURIComponent(customerId)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const { customer, history, attended } = data;
  const members = await getMembersIfAllowed();
  const names = Object.fromEntries(members.map((m) => [m.userId, m.name]));
  const { currency, timezone } = me.organisation.settings;
  const canEdit = can(me, 'customers.manage');

  return (
    <PageBody>
      <PageHeader
        title={customer.name ?? customer.phone ?? 'Customer'}
        description={`Customer since ${formatDateTime(customer.createdAt, timezone)}.`}
        badge={
          customer.consent.marketing ? <Badge variant="outline">Marketing: yes</Badge> : undefined
        }
      />
      <div className="grid gap-6 *:min-w-0 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
            </CardHeader>
            <CardContent>
              <CustomerForm
                customer={customer}
                canEdit={canEdit}
                phoneCountryCode={me.organisation.settings.phoneCountryCode}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Purchases</CardTitle>
              <CardDescription>Across all your events, newest first.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>When</TableHead>
                    <TableHead className="text-right">Tickets</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((order) => (
                    <TableRow key={order.orderId}>
                      <TableCell className="font-mono">#{order.ref}</TableCell>
                      <TableCell>
                        <Link href={`/events/${order.eventId}/orders`} className="hover:underline">
                          {order.eventName}
                        </Link>
                        <span className="block text-xs text-muted-foreground">
                          {order.gateName}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm">
                        {formatDateTime(order.soldAt, timezone)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{order.tickets}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(order.totalMinor, order.currency)}
                        {order.status === 'completed' && order.refundedMinor ? (
                          <span className="block text-xs text-muted-foreground">
                            {formatMoney(order.refundedMinor, order.currency)} refunded
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <Badge variant={order.status === 'completed' ? 'outline' : 'secondary'}>
                          {order.status === 'completed' && order.refundedMinor
                            ? 'Partly refunded'
                            : STATUS[order.status]}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>At a glance</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <dt className="text-muted-foreground">Spent</dt>
                <dd className="text-right tabular-nums">
                  {formatMoney(customer.totalSpentMinor, currency)}
                </dd>
                <dt className="text-muted-foreground">Orders</dt>
                <dd className="text-right tabular-nums">{customer.orderCount}</dd>
                <dt className="text-muted-foreground">First purchase</dt>
                <dd className="text-right">
                  {customer.firstPurchaseAt
                    ? formatDateTime(customer.firstPurchaseAt, timezone)
                    : '—'}
                </dd>
                <dt className="text-muted-foreground">Last purchase</dt>
                <dd className="text-right">
                  {customer.lastPurchaseAt
                    ? formatDateTime(customer.lastPurchaseAt, timezone)
                    : '—'}
                </dd>
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Marketing consent</CardTitle>
            </CardHeader>
            <CardContent>
              <ConsentPanel
                customer={customer}
                canEdit={canEdit}
                timezone={timezone}
                names={names}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Attended</CardTitle>
              <CardDescription>Events where they bought at the gate.</CardDescription>
            </CardHeader>
            <CardContent>
              {attended.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  None: every purchase was voided or refunded.
                </p>
              ) : (
                <ul className="flex flex-col gap-2 text-sm">
                  {attended.map((event) => (
                    <li key={event.eventId} className="flex justify-between gap-2">
                      <Link href={`/events/${event.eventId}/attendees`} className="hover:underline">
                        {event.eventName}
                      </Link>
                      <span className="text-muted-foreground">
                        {formatDateTime(event.firstAt, timezone)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </PageBody>
  );
}
