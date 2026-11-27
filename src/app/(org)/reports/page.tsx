import Form from 'next/form';
import Link from 'next/link';
import { Suspense } from 'react';
import { DownloadButton } from '@/components/download-button';
import { NoAccess } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { ShiftsTable } from '@/components/reports/shifts-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { exportSalesReport, exportShiftsReport } from '@/lib/actions/exports';
import { getMembersIfAllowed } from '@/lib/api/events';
import { api, getMe } from '@/lib/api/server';
import type { AuditEntry, Me, RaveEvent, SalesReport, Shift } from '@/lib/api/types';
import { formatDateTime, formatMoney } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Reports' };

type Tab = 'sales' | 'shifts' | 'audit';
const pick = (value: string | string[] | undefined) =>
  typeof value === 'string' && value ? value : undefined;

export default function Page({ searchParams }: PageProps<'/reports'>) {
  return (
    <PageBody>
      <PageHeader
        title="Reports"
        description="Sales by day and event, cash-ups, and the audit log. Dates are in your organisation's timezone."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </PageBody>
  );
}

async function Reports({ searchParams }: { searchParams: PageProps<'/reports'>['searchParams'] }) {
  const [me, query] = await Promise.all([getMe(), searchParams]);
  if (!can(me, 'reports.read')) return <NoAccess />;
  const requested = pick(query.tab);
  const tab: Tab =
    requested === 'shifts' || (requested === 'audit' && can(me, 'audit.read'))
      ? requested
      : 'sales';
  const filter = { from: pick(query.from), to: pick(query.to), eventId: pick(query.eventId) };
  const { events } = await api<{ events: RaveEvent[] }>('/v1/events');
  const tabs: { key: Tab; label: string }[] = [
    { key: 'sales', label: 'Sales' },
    { key: 'shifts', label: 'Cash-ups' },
    ...(can(me, 'audit.read') ? [{ key: 'audit' as const, label: 'Audit log' }] : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Reports" className="flex gap-2">
        {tabs.map((t) => (
          <Button key={t.key} asChild size="sm" variant={t.key === tab ? 'secondary' : 'ghost'}>
            <Link href={`/reports?tab=${t.key}`} aria-current={t.key === tab ? 'page' : undefined}>
              {t.label}
            </Link>
          </Button>
        ))}
      </nav>
      <Form action="/reports" className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="tab" value={tab} />
        <label className="flex flex-col gap-1 text-sm">
          From
          <Input type="date" name="from" defaultValue={filter.from} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          To
          <Input type="date" name="to" defaultValue={filter.to} />
        </label>
        {tab !== 'audit' ? (
          <NativeSelect name="eventId" defaultValue={filter.eventId ?? ''} aria-label="Event">
            <NativeSelectOption value="">All events</NativeSelectOption>
            {events.map((event) => (
              <NativeSelectOption key={event.id} value={event.id}>
                {event.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        ) : (
          <Input
            name="action"
            defaultValue={pick(query.action)}
            placeholder="Action, for example order"
            className="w-56"
          />
        )}
        <Button type="submit" variant="secondary">
          Show
        </Button>
      </Form>
      {tab === 'sales' ? <Sales me={me} filter={filter} /> : null}
      {tab === 'shifts' ? <CashUps me={me} filter={filter} /> : null}
      {tab === 'audit' ? (
        <AuditLog
          me={me}
          filter={{
            from: filter.from,
            to: filter.to,
            action: pick(query.action),
            page: pick(query.page),
          }}
        />
      ) : null}
    </div>
  );
}

function search(params: Record<string, string | undefined>) {
  return new URLSearchParams(
    Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1])),
  ).toString();
}

async function Sales({
  me,
  filter,
}: {
  me: Me;
  filter: { from?: string; to?: string; eventId?: string };
}) {
  const report = await api<SalesReport>(`/v1/reports/sales?${search(filter)}`);
  const money = (minor: number) => formatMoney(minor, report.currency);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {report.from} to {report.to} ({report.timezone})
        </span>
        <DownloadButton action={exportSalesReport.bind(null, filter)} />
      </div>
      {report.rows.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No sales in this period.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Event</TableHead>
              <TableHead className="text-right">Orders</TableHead>
              <TableHead className="text-right">Tickets</TableHead>
              <TableHead className="text-right">Gross</TableHead>
              <TableHead className="text-right">Discounts</TableHead>
              <TableHead className="text-right">Tax</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead className="text-right">Cash</TableHead>
              <TableHead className="text-right">Card</TableHead>
              <TableHead className="text-right">Bank transfer</TableHead>
              <TableHead className="text-right">Voided / refunded</TableHead>
              <TableHead className="text-right">Expenses</TableHead>
              <TableHead className="text-right">Net after expenses</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.rows.map((row) => (
              <TableRow key={`${row.day}-${row.eventId}`}>
                <TableCell>{row.day}</TableCell>
                <TableCell>{row.eventName}</TableCell>
                <TableCell className="text-right tabular-nums">{row.orderCount}</TableCell>
                <TableCell className="text-right tabular-nums">{row.ticketCount}</TableCell>
                <TableCell className="text-right tabular-nums">{money(row.grossMinor)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {money(row.discountMinor)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{money(row.taxMinor)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {money(row.revenueMinor)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{money(row.cashMinor)}</TableCell>
                <TableCell className="text-right tabular-nums">{money(row.cardMinor)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {money(row.transferMinor ?? 0)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {row.reversedMinor
                    ? `${row.reversedCount}${row.partialRefundCount ? ` + ${row.partialRefundCount} partly` : ''} · ${money(row.reversedMinor)}`
                    : '—'}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {row.expensesMinor ? money(row.expensesMinor) : '—'}
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {money(row.netAfterExpensesMinor ?? row.revenueMinor)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2}>Total</TableCell>
              <TableCell className="text-right tabular-nums">{report.totals.orderCount}</TableCell>
              <TableCell className="text-right tabular-nums">{report.totals.ticketCount}</TableCell>
              <TableCell className="text-right tabular-nums">
                {money(report.totals.grossMinor)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {money(report.totals.discountMinor)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {money(report.totals.taxMinor)}
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">
                {money(report.totals.revenueMinor)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {money(report.totals.cashMinor)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {money(report.totals.cardMinor)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {money(report.totals.transferMinor ?? 0)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {report.totals.reversedCount}
                {report.totals.partialRefundCount
                  ? ` + ${report.totals.partialRefundCount} partly`
                  : ''}{' '}
                · {money(report.totals.reversedMinor)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {money(report.totals.expensesMinor ?? 0)}
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">
                {money(report.totals.netAfterExpensesMinor ?? report.totals.revenueMinor)}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      )}
      <p className="text-xs text-muted-foreground">
        Revenue counts completed orders by the time they were sold. Expenses are cash paid out of
        drawers, by the day they were paid, and are not part of revenue or tax.{' '}
        {me.organisation.settings.tax.pricesIncludeTax
          ? 'Prices include tax.'
          : 'Tax is added to prices.'}
      </p>
    </div>
  );
}

async function CashUps({
  me,
  filter,
}: {
  me: Me;
  filter: { from?: string; to?: string; eventId?: string };
}) {
  const [report, members] = await Promise.all([
    api<{ from: string; to: string; currency: string; timezone: string; shifts: Shift[] }>(
      `/v1/reports/shifts?${search(filter)}`,
    ),
    getMembersIfAllowed(),
  ]);
  const names = Object.fromEntries(members.map((m) => [m.userId, m.name]));
  const variance = report.shifts.reduce((sum, s) => sum + (s.varianceMinor ?? 0), 0);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          Shifts closed {report.from} to {report.to} · net variance{' '}
          {formatMoney(variance, report.currency)}
        </span>
        <DownloadButton action={exportShiftsReport.bind(null, filter)} />
      </div>
      <ShiftsTable
        shifts={report.shifts}
        names={names}
        currency={report.currency}
        timezone={me.organisation.settings.timezone}
        canReview={false}
        showEvent
      />
    </div>
  );
}

async function AuditLog({
  me,
  filter,
}: {
  me: Me;
  filter: { from?: string; to?: string; action?: string; page?: string };
}) {
  const [log, members] = await Promise.all([
    api<{ entries: AuditEntry[]; total: number; page: number; pageSize: number }>(
      `/v1/audit-log?${search(filter)}`,
    ),
    getMembersIfAllowed(),
  ]);
  const names = Object.fromEntries(members.map((m) => [m.userId, m.name]));
  const pages = Math.max(1, Math.ceil(log.total / log.pageSize));
  const pageLink = (page: number) =>
    `/reports?${search({ tab: 'audit', ...filter, page: page > 1 ? String(page) : undefined })}`;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Changes to settings, team, events, gate POS, orders, cash drawers and customers, and every
        export. Raveable staff looking at or changing your organisation are listed too. Kept for two
        years.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Who</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>What</TableHead>
            <TableHead>Details</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {log.entries.map((entry) => (
            <TableRow key={entry.id}>
              <TableCell className="text-sm whitespace-nowrap">
                {formatDateTime(entry.at, me.organisation.settings.timezone)}
              </TableCell>
              <TableCell className="text-sm">
                {entry.scope === 'platform'
                  ? 'Raveable staff'
                  : (names[entry.actorId] ?? entry.actorId)}
              </TableCell>
              <TableCell className="font-mono text-xs">{entry.action}</TableCell>
              <TableCell className="text-sm">{entry.target.label ?? entry.target.type}</TableCell>
              <TableCell
                className="max-w-md truncate font-mono text-xs text-muted-foreground"
                title={JSON.stringify(entry.details)}
              >
                {Object.keys(entry.details).length ? JSON.stringify(entry.details) : ''}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-muted-foreground">
            Page {log.page} of {pages}
          </span>
          {log.page > 1 ? (
            <Button asChild variant="outline" size="sm">
              <Link href={pageLink(log.page - 1)}>Previous</Link>
            </Button>
          ) : null}
          {log.page < pages ? (
            <Button asChild variant="outline" size="sm">
              <Link href={pageLink(log.page + 1)}>Next</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
