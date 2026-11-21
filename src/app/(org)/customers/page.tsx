import { Suspense } from 'react';
import { CustomerFilters } from '@/components/customers/customer-filters';
import { CustomersTable } from '@/components/customers/customers-table';
import { Pager } from '@/components/customers/pager';
import { DownloadButton } from '@/components/download-button';
import { Notice } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { exportCustomers } from '@/lib/actions/exports';
import { api, getMe } from '@/lib/api/server';
import type { Customer, RaveEvent } from '@/lib/api/types';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Customers' };

const pick = (value: string | string[] | undefined) =>
  typeof value === 'string' && value ? value : undefined;

export default function Page({ searchParams }: PageProps<'/customers'>) {
  return (
    <PageBody>
      <PageHeader
        title="Customers"
        description="One profile per person across all your events, built from the details taken at the POS."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Customers searchParams={searchParams} />
      </Suspense>
    </PageBody>
  );
}

async function Customers({
  searchParams,
}: {
  searchParams: PageProps<'/customers'>['searchParams'];
}) {
  const me = await getMe();
  if (!can(me, 'customers.read')) {
    return (
      <Notice title="Customers are not shared with Event Managers">
        An Owner can turn this on in Settings (“Event Managers can see customers”).
      </Notice>
    );
  }
  const query = await searchParams;
  const filter = {
    q: pick(query.q),
    segment: pick(query.segment),
    tag: pick(query.tag),
    eventId: pick(query.eventId),
  };
  const page = Math.max(1, Number(pick(query.page) ?? 1) || 1);
  const search = new URLSearchParams(
    Object.entries({ ...filter, page: String(page) }).filter((entry): entry is [string, string] =>
      Boolean(entry[1]),
    ),
  );
  const [list, { tags }, { events }] = await Promise.all([
    api<{ customers: Customer[]; total: number; page: number; pageSize: number }>(
      `/v1/customers?${search}`,
    ),
    api<{ tags: { tag: string; count: number }[] }>('/v1/customers/tags'),
    api<{ events: RaveEvent[] }>('/v1/events'),
  ]);
  const { currency, timezone } = me.organisation.settings;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <CustomerFilters action="/customers" values={filter} tags={tags} events={events} />
        {me.features.customerExport ? (
          <DownloadButton action={exportCustomers.bind(null, filter)} />
        ) : null}
      </div>
      <CustomersTable
        rows={list.customers.map((customer) => ({ customer }))}
        currency={currency}
        timezone={timezone}
      />
      <Pager
        path="/customers"
        params={filter}
        page={list.page}
        pageSize={list.pageSize}
        total={list.total}
      />
    </div>
  );
}
