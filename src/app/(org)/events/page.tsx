import { Plus } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { Notice } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api, getMe } from '@/lib/api/server';
import type { EventStatus, RaveEvent } from '@/lib/api/types';
import { STATUS_LABELS, formatDateRange } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Events' };

const FILTERS: (EventStatus | 'all')[] = ['all', 'draft', 'on_sale', 'live', 'closed'];

export default function Page({ searchParams }: PageProps<'/events'>) {
  return (
    <PageBody>
      <PageHeader
        title="Events"
        description="Every event you can access. Owners see all of them; Event Managers see theirs."
        actions={
          <Suspense>
            <NewEventButton />
          </Suspense>
        }
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <EventList searchParams={searchParams} />
      </Suspense>
    </PageBody>
  );
}

async function NewEventButton() {
  const me = await getMe();
  if (!can(me, 'events.create')) return null;
  return (
    <Button asChild>
      <Link href="/events/new">
        <Plus />
        New event
      </Link>
    </Button>
  );
}

async function EventList({ searchParams }: { searchParams: PageProps<'/events'>['searchParams'] }) {
  const { status: raw } = await searchParams;
  const status =
    FILTERS.includes(raw as EventStatus) && raw !== 'all' ? (raw as EventStatus) : null;
  const [me, { events }] = await Promise.all([
    getMe(),
    api<{ events: RaveEvent[] }>(`/v1/events${status ? `?status=${status}` : ''}`),
  ]);
  const { timezone } = me.organisation.settings;

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => {
          const active = (filter === 'all' && !status) || filter === status;
          return (
            <Button key={filter} asChild size="sm" variant={active ? 'secondary' : 'ghost'}>
              <Link
                href={filter === 'all' ? '/events' : `/events?status=${filter}`}
                aria-current={active ? 'page' : undefined}
              >
                {filter === 'all' ? 'All' : STATUS_LABELS[filter]}
              </Link>
            </Button>
          );
        })}
      </nav>

      {events.length === 0 ? (
        <Notice
          title={status ? `No ${STATUS_LABELS[status].toLowerCase()} events` : 'No events yet'}
        >
          {can(me, 'events.create')
            ? 'Create an event to set up ticket types and gates.'
            : 'You see events once you are assigned to them.'}
        </Notice>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event</TableHead>
              <TableHead>When</TableHead>
              <TableHead>Venue</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Tickets allocated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.map((event) => (
              <TableRow key={event.id}>
                <TableCell className="font-medium">
                  <Link href={`/events/${event.id}/overview`} className="hover:underline">
                    {event.name}
                  </Link>
                </TableCell>
                <TableCell>{formatDateRange(event.startsAt, event.endsAt, timezone)}</TableCell>
                <TableCell className="text-muted-foreground">{event.venue || '—'}</TableCell>
                <TableCell>
                  <StatusBadge status={event.status} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {event.allocatedQuota.toLocaleString()} / {event.capacity.toLocaleString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
