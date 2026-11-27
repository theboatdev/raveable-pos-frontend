import { Suspense } from 'react';
import { NoAccess } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { ShiftsTable } from '@/components/reports/shifts-table';
import { Skeleton } from '@/components/ui/skeleton';
import { getEventContext, getMembersIfAllowed } from '@/lib/api/events';
import { api } from '@/lib/api/server';
import type { Shift } from '@/lib/api/types';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Shifts & cash-up' };

export default function Page({ params }: PageProps<'/events/[eventId]/shifts'>) {
  return (
    <PageBody>
      <PageHeader
        title="Shifts & cash-up"
        description="Each cashier's drawer: the cash counted at opening, cash taken, what their tray counted, and the difference. Count a tray after its cashier ends their shift, then sign the cash-up off."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Shifts params={params} />
      </Suspense>
    </PageBody>
  );
}

async function Shifts({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { me, event, currency, timezone } = await getEventContext(eventId);
  if (!can(me, 'events.manage')) return <NoAccess />;
  const [{ shifts }, members] = await Promise.all([
    api<{ shifts: Shift[] }>(`/v1/events/${event.id}/shifts`),
    getMembersIfAllowed(),
  ]);
  const names = Object.fromEntries(members.map((m) => [m.userId, m.name]));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Expected cash = cash counted at opening + the drawer’s completed cash sales − cash paid out
        as expenses. A void, refund or expense recorded later lowers it. Counts are blind: the
        expected cash shows only once the tray is counted. A cashier cannot open another drawer at
        the gate until their last one is counted.
      </p>
      <ShiftsTable
        shifts={shifts}
        names={names}
        currency={currency}
        timezone={timezone}
        canReview
      />
    </div>
  );
}
