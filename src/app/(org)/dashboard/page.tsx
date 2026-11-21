import { CircleCheck, Circle } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { AutoRefresh } from '@/components/auto-refresh';
import { Notice } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { StatusBadge } from '@/components/status-badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Meter, Stat } from '@/components/stat';
import { api, getMe } from '@/lib/api/server';
import type { Dashboard as DashboardData, OnboardingStep } from '@/lib/api/types';
import { formatDateRange, formatMoney } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Dashboard' };

const STEPS: Record<OnboardingStep['key'], { title: string; description: string; href: string }> = {
  settings: {
    title: 'Check your organisation settings',
    description: 'Currency, timezone and tax.',
    href: '/settings',
  },
  team: { title: 'Invite your team', description: 'Event Managers and Cashiers.', href: '/team' },
  event: {
    title: 'Create your first event',
    description: 'Details and capacity.',
    href: '/events/new',
  },
  ticket_types: {
    title: 'Add ticket types',
    description: 'Prices and quotas within capacity.',
    href: '/events',
  },
  gates: { title: 'Add gates', description: 'Where tickets are sold.', href: '/events' },
  on_sale: {
    title: 'Put an event on sale',
    description: 'From the event’s settings.',
    href: '/events',
  },
};

export default function Page() {
  return (
    <PageBody>
      <PageHeader title="Dashboard" />
      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <Dashboard />
      </Suspense>
    </PageBody>
  );
}

async function Dashboard() {
  const me = await getMe();
  return (
    <div className="flex flex-col gap-6">
      {me.role === 'owner' ? <OnboardingChecklist /> : null}
      {can(me, 'reports.read') ? (
        <SalesAtAGlance timezone={me.organisation.settings.timezone} />
      ) : null}
    </div>
  );
}

async function SalesAtAGlance({ timezone }: { timezone: string }) {
  const data = await api<DashboardData>('/v1/reports/dashboard');
  const money = (minor: number) => formatMoney(minor, data.currency);
  const { today, last7Days, allTime } = data.totals;

  return (
    <>
      <AutoRefresh seconds={60} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label="Today"
          value={money(today.revenueMinor)}
          detail={`${today.ticketCount} tickets`}
        />
        <Stat
          label="Last 7 days"
          value={money(last7Days.revenueMinor)}
          detail={`${last7Days.ticketCount} tickets`}
        />
        <Stat
          label="All time"
          value={money(allTime.revenueMinor)}
          detail={`${allTime.ticketCount} tickets`}
        />
      </div>
      <div className="flex flex-col gap-3">
        <h2 className="font-semibold">Live and upcoming events</h2>
        {data.events.length === 0 ? (
          <Notice title="No live or upcoming events">
            <Link href="/events/new" className="underline">
              Create an event
            </Link>{' '}
            to start selling.
          </Notice>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.events.map((event) => (
              <Link key={event.id} href={`/events/${event.id}/overview`}>
                <Card className="h-full transition-colors hover:bg-muted/50">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between gap-2">
                      <span className="truncate">{event.name}</span>
                      <StatusBadge status={event.status} />
                    </CardTitle>
                    <CardDescription>
                      {formatDateRange(event.startsAt, event.endsAt, timezone)}
                      {event.venue ? ` · ${event.venue}` : ''}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2 text-sm">
                    <Meter
                      value={event.ticketCount}
                      max={event.capacity}
                      label={`${event.name} tickets sold`}
                    />
                    <div className="flex justify-between">
                      <span>
                        {event.ticketCount.toLocaleString()} / {event.capacity.toLocaleString()}{' '}
                        sold
                      </span>
                      <span className="tabular-nums">{money(event.revenueMinor)}</span>
                    </div>
                    {event.todayRevenueMinor > 0 ? (
                      <span className="text-muted-foreground">
                        Today: {money(event.todayRevenueMinor)}
                      </span>
                    ) : null}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

async function OnboardingChecklist() {
  const { steps, complete } = await api<{ steps: OnboardingStep[]; complete: boolean }>(
    '/v1/organisation/onboarding',
  );
  if (complete) return null;
  const done = steps.filter((step) => step.done).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Get set up</CardTitle>
        <CardDescription>
          {done} of {steps.length} done. Everything you need before selling at the gate.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col divide-y">
          {steps.map((step) => {
            const info = STEPS[step.key];
            return (
              <li key={step.key} className="flex items-center gap-3 py-3">
                {step.done ? (
                  <CircleCheck className="size-5 shrink-0 text-emerald-600" aria-label="Done" />
                ) : (
                  <Circle className="size-5 shrink-0 text-muted-foreground" aria-label="To do" />
                )}
                <div className="flex flex-1 flex-col">
                  <span
                    className={step.done ? 'text-muted-foreground line-through' : 'font-medium'}
                  >
                    {info.title}
                  </span>
                  <span className="text-sm text-muted-foreground">{info.description}</span>
                </div>
                {step.done ? null : (
                  <Link
                    href={info.href}
                    className="text-sm font-medium underline-offset-4 hover:underline"
                  >
                    Start
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
