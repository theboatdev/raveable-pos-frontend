import { Suspense } from 'react';
import { GatePosList } from '@/components/events/gate-pos';
import { GatesManager } from '@/components/events/gates-manager';
import { PageBody, PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { getEventContext, getGates, getMembersIfAllowed, getTicketTypes } from '@/lib/api/events';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Gates & POS' };

export default function Page({ params }: PageProps<'/events/[eventId]/gates'>) {
  return (
    <PageBody>
      <PageHeader
        title="Gates & POS"
        description="Entry points where tickets are sold, each with its own POS. An Owner sets up a gate's POS: the tickets it may sell, its wristbands, the cash its drawer opens with, and who sells there."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Gates params={params} />
      </Suspense>
    </PageBody>
  );
}

async function Gates({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const [{ me, event, currency, canEdit }, gates, ticketTypes, members] = await Promise.all([
    getEventContext(eventId),
    getGates(eventId),
    getTicketTypes(eventId),
    getMembersIfAllowed(),
  ]);
  const names = Object.fromEntries(members.map((member) => [member.userId, member.name]));

  return (
    <div className="flex flex-col gap-6">
      <GatesManager eventId={event.id} gates={gates} cashierNames={names} canEdit={canEdit} />
      <GatePosList
        eventId={event.id}
        gates={gates}
        ticketTypes={ticketTypes}
        members={members}
        currency={currency}
        me={me.userId}
        canSetUp={can(me, 'pos.provision') && event.status !== 'closed'}
      />
    </div>
  );
}
