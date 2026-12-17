import Link from 'next/link';
import { Suspense } from 'react';
import { AutoRefresh } from '@/components/auto-refresh';
import { NoAccess } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { Meter, Stat } from '@/components/stat';
import { StatusBadge } from '@/components/status-badge';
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
import { getEventContext, getMembersIfAllowed } from '@/lib/api/events';
import { api } from '@/lib/api/server';
import type { EventOverview } from '@/lib/api/types';
import { PAYMENT_LABEL, formatDateRange, formatDateTime, formatMoney } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Overview' };

export default function Page({ params }: PageProps<'/events/[eventId]/overview'>) {
  return (
    <PageBody>
      <PageHeader
        title="Overview"
        description="Live sales against capacity. Refreshes every 30 seconds."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Overview params={params} />
      </Suspense>
    </PageBody>
  );
}

async function Overview({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { me, event, currency, timezone } = await getEventContext(eventId);
  if (!can(me, 'events.manage')) return <NoAccess />;
  const [data, members] = await Promise.all([
    api<EventOverview>(`/v1/events/${event.id}/overview`),
    getMembersIfAllowed(),
  ]);
  const names = Object.fromEntries(members.map((m) => [m.userId, m.name]));
  const money = (minor: number) => formatMoney(minor, currency);
  const { totals } = data;
  const partly = totals.reversed.partiallyRefunded;
  // Whole orders voided or refunded, plus what partial refunds handed back.
  const reversedAmount =
    (totals.reversed.voided?.amountMinor ?? 0) +
    (totals.reversed.refunded?.amountMinor ?? 0) +
    (partly?.amountMinor ?? 0);

  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh />
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <StatusBadge status={data.event.status} />
        {formatDateRange(data.event.startsAt, data.event.endsAt, timezone)}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat
          label="Tickets sold"
          value={`${totals.ticketsSold.toLocaleString()} / ${data.event.capacity.toLocaleString()}`}
          detail={`${Math.round((totals.ticketsSold / Math.max(1, data.event.capacity)) * 100)}% of capacity`}
        />
        <Stat
          label="Revenue"
          value={money(totals.revenueMinor)}
          detail={`${totals.orderCount} orders`}
        />
        <Stat
          label="Expenses"
          value={money(totals.expensesMinor ?? 0)}
          detail={`Net after expenses ${money(totals.netAfterExpensesMinor ?? totals.revenueMinor)}`}
        />
        <Stat
          label="Voided or refunded"
          value={money(reversedAmount)}
          detail={`${(totals.reversed.voided?.orderCount ?? 0) + (totals.reversed.refunded?.orderCount ?? 0)} orders${partly ? ` · ${partly.orderCount} partly refunded` : ''}`}
        />
        <Stat
          label="Needs attention"
          value={String(totals.pendingReversals + totals.oversoldCount)}
          detail={`${totals.pendingReversals} awaiting approval · ${totals.oversoldCount} oversold offline`}
        />
      </div>
      {totals.pendingReversals > 0 ? (
        <Link
          href={`/events/${event.id}/orders?status=pending_reversal`}
          className="text-sm underline"
        >
          Review {totals.pendingReversals} void or refund{' '}
          {totals.pendingReversals === 1 ? 'request' : 'requests'}
        </Link>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>By ticket type</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket type</TableHead>
                <TableHead className="w-1/3">Sold of quota</TableHead>
                <TableHead className="text-right">Sold</TableHead>
                <TableHead className="text-right">Gross</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.byTicketType.map((row) => (
                <TableRow key={row.ticketTypeId}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell>
                    <Meter value={row.sold} max={row.quota} label={`${row.name} sold`} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.sold.toLocaleString()} / {row.quota.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{money(row.grossMinor)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Gates and POS</CardTitle>
          <CardDescription>
            Sales per gate, its bands, its cash drawer, and who is selling there now.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Gate</TableHead>
                <TableHead className="text-right">Tickets</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="text-right">Bands left</TableHead>
                <TableHead>Drawers open</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.byGate.map((gate) => (
                <TableRow key={gate.gateId}>
                  <TableCell className="font-medium">
                    {gate.name}
                    {gate.pos && gate.pos.sellingNow.length > 0 ? (
                      <span className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                        <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
                        {gate.pos.sellingNow.map((id) => names[id] ?? 'Cashier').join(', ')}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{gate.ticketCount}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {money(gate.revenueMinor)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {gate.pos
                      ? `${Math.max(0, gate.pos.bandsLeft)} / ${gate.pos.bandsIssued}`
                      : '—'}
                  </TableCell>
                  <TableCell className="text-sm">
                    {!gate.pos ? (
                      <span className="text-muted-foreground">POS not set up</span>
                    ) : gate.pos.drawers.length > 0 ? (
                      <span className="flex flex-col items-start gap-1">
                        {gate.pos.drawers.map((drawer) => (
                          <Badge key={drawer.id} variant="outline">
                            {names[drawer.openedBy] ?? 'Cashier'} · since{' '}
                            {formatDateTime(drawer.openedAt, timezone)} ·{' '}
                            {money(drawer.expectedCashMinor)}
                          </Badge>
                        ))}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">None open</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-6 *:min-w-0 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>By cashier</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {data.byCashier.length === 0 ? (
                  <TableRow>
                    <TableCell className="text-muted-foreground">No sales yet.</TableCell>
                  </TableRow>
                ) : (
                  data.byCashier.map((row) => (
                    <TableRow key={row.userId}>
                      <TableCell>{names[row.userId] ?? 'Former member'}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.ticketCount} tickets
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {money(row.revenueMinor)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>By payment method</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {(['cash', 'card', 'bank_transfer'] as const).map((method) => {
                  const row = data.byPayment.find((p) => p.method === method);
                  return (
                    <TableRow key={method}>
                      <TableCell>{PAYMENT_LABEL[method]}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row?.orderCount ?? 0} orders
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {money(row?.revenueMinor ?? 0)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
