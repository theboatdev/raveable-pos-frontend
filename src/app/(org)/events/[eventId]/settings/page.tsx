import { Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { ConfirmAction } from '@/components/confirm-action';
import { DiscountPresetsEditor } from '@/components/events/discount-presets-editor';
import { EventDetailsForm } from '@/components/events/event-details-form';
import { EventStatusCard } from '@/components/events/event-status-card';
import { StaffAssignments } from '@/components/events/staff-assignments';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { deleteEvent } from '@/lib/actions/events';
import { getEventContext, getMembersIfAllowed } from '@/lib/api/events';
import { can } from '@/lib/permissions';

export const metadata = { title: 'Event settings' };

export default function Page({ params }: PageProps<'/events/[eventId]/settings'>) {
  return (
    <PageBody>
      <PageHeader
        title="Event settings"
        description="Details, capacity, status, staff assignments and discount presets."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <EventSettings params={params} />
      </Suspense>
    </PageBody>
  );
}

async function EventSettings({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const [{ me, event, currency, timezone, canEdit }, members] = await Promise.all([
    getEventContext(eventId),
    getMembersIfAllowed(),
  ]);
  const canManage = can(me, 'events.manage');

  return (
    <div className="flex flex-col gap-6">
      <EventStatusCard eventId={event.id} status={event.status} canEdit={canManage} />

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <EventDetailsForm
            event={event}
            timezone={timezone}
            submitLabel="Save details"
            disabled={!canEdit}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Staff</CardTitle>
          <CardDescription>
            Owners can open every event. Event Managers see the events they are assigned to here;
            Cashiers, the events whose gate POS they are attached to.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <StaffAssignments
            eventId={event.id}
            managerIds={event.managerIds}
            members={members}
            canEdit={canEdit}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Discount presets</CardTitle>
          <CardDescription>Discounts cashiers can apply at the gate.</CardDescription>
        </CardHeader>
        <CardContent>
          <DiscountPresetsEditor
            eventId={event.id}
            presets={event.discountPresets}
            currency={currency}
            canEdit={canEdit}
          />
        </CardContent>
      </Card>

      {canManage && event.status === 'draft' ? (
        <Card>
          <CardHeader>
            <CardTitle>Delete event</CardTitle>
            <CardDescription>
              Only Draft events can be deleted. Its ticket types and gates go with it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ConfirmAction
              trigger={
                <Button variant="destructive">
                  <Trash2 />
                  Delete event
                </Button>
              }
              title={`Delete ${event.name}?`}
              description="This cannot be undone."
              confirmLabel="Delete"
              action={deleteEvent.bind(null, event.id)}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
