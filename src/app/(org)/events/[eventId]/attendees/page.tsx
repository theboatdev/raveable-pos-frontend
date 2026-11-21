import { Suspense } from 'react';
import { CustomerFilters } from '@/components/customers/customer-filters';
import { CustomersTable } from '@/components/customers/customers-table';
import { Pager } from '@/components/customers/pager';
import { DownloadButton } from '@/components/download-button';
import { Notice } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { exportAttendees } from '@/lib/actions/exports';
import { getEventContext } from '@/lib/api/events';
import { api } from '@/lib/api/server';
import type { Attendee } from '@/lib/api/types';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Attendees' };

const pick = (value: string | string[] | undefined) =>
  typeof value === 'string' && value ? value : undefined;

export default function Page({ params, searchParams }: PageProps<'/events/[eventId]/attendees'>) {
  return (
    <PageBody>
      <PageHeader
        title="Attendees"
        description="Your customer database filtered to this event: the same records, with what each person bought here."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Attendees params={params} searchParams={searchParams} />
      </Suspense>
    </PageBody>
  );
}

async function Attendees({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: PageProps<'/events/[eventId]/attendees'>['searchParams'];
}) {
  const [{ eventId }, query] = await Promise.all([params, searchParams]);
  const { me, event, currency, timezone } = await getEventContext(eventId);
  if (!can(me, 'customers.read')) {
    return (
      <Notice title="Customers are not shared with Event Managers">
        An Owner can turn this on in Settings (“Event Managers can see customers”).
      </Notice>
    );
  }
  const filter = { q: pick(query.q), segment: pick(query.segment), tag: pick(query.tag) };
  const page = Math.max(1, Number(pick(query.page) ?? 1) || 1);
  const search = new URLSearchParams(
    Object.entries({ ...filter, page: String(page) }).filter((entry): entry is [string, string] =>
      Boolean(entry[1]),
    ),
  );
  const [list, { tags }] = await Promise.all([
    api<{ attendees: Attendee[]; total: number; page: number; pageSize: number }>(
      `/v1/events/${event.id}/attendees?${search}`,
    ),
    api<{ tags: { tag: string; count: number }[] }>('/v1/customers/tags'),
  ]);
  const path = `/events/${event.id}/attendees`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <CustomerFilters action={path} values={filter} tags={tags} />
        {me.features.customerExport ? (
          <DownloadButton action={exportAttendees.bind(null, event.id, filter)} />
        ) : null}
      </div>
      <CustomersTable rows={list.attendees} currency={currency} timezone={timezone} eventColumns />
      <Pager
        path={path}
        params={filter}
        page={list.page}
        pageSize={list.pageSize}
        total={list.total}
      />
    </div>
  );
}
