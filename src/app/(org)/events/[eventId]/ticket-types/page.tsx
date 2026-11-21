import { Suspense } from 'react';
import { TicketTypesManager } from '@/components/events/ticket-types-manager';
import { PageBody, PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { getEventContext, getTicketTypes } from '@/lib/api/events';

export const metadata = { title: 'Ticket types' };

export default function Page({ params }: PageProps<'/events/[eventId]/ticket-types'>) {
  return (
    <PageBody>
      <PageHeader
        title="Ticket types"
        description="Name, price, quota, sales window and valid gates. Quotas cannot add up to more than the event's capacity."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <TicketTypes params={params} />
      </Suspense>
    </PageBody>
  );
}

async function TicketTypes({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const [{ event, currency, timezone, canEdit }, ticketTypes] = await Promise.all([
    getEventContext(eventId),
    getTicketTypes(eventId),
  ]);
  return (
    <TicketTypesManager
      event={event}
      ticketTypes={ticketTypes}
      currency={currency}
      timezone={timezone}
      canEdit={canEdit}
    />
  );
}
