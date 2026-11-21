import Link from 'next/link';
import { Suspense } from 'react';
import { EventDetailsForm } from '@/components/events/event-details-form';
import { EventSummary } from '@/components/events/event-summary';
import { GatesManager } from '@/components/events/gates-manager';
import { PutOnSaleButton } from '@/components/events/put-on-sale-button';
import { TicketTypesManager } from '@/components/events/ticket-types-manager';
import { WIZARD_STEPS, WizardSteps, type WizardStep } from '@/components/events/wizard-steps';
import { NoAccess } from '@/components/notice';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { getEventContext, getGates, getTicketTypes } from '@/lib/api/events';
import { getMe } from '@/lib/api/server';
import { can } from '@/lib/permissions';

export const metadata = { title: 'New event' };

/**
 * Wizard: details → ticket types → gates → review. The first step saves a Draft, so
 * the rest can be finished later; the URL (?eventId=&step=) keeps the place.
 */
export default function Page({ searchParams }: PageProps<'/events/new'>) {
  return (
    <PageBody>
      <PageHeader
        title="New event"
        description="Saved as a Draft after the first step, so you can finish it later."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Wizard searchParams={searchParams} />
      </Suspense>
    </PageBody>
  );
}

async function Wizard({
  searchParams,
}: {
  searchParams: PageProps<'/events/new'>['searchParams'];
}) {
  const query = await searchParams;
  const eventId = typeof query.eventId === 'string' ? query.eventId : undefined;
  const requested = WIZARD_STEPS.find((step) => step.key === query.step)?.key;
  const step: WizardStep = eventId ? (requested ?? 'ticket-types') : 'details';

  const me = await getMe();
  if (!can(me, 'events.create')) return <NoAccess />;
  const { timezone, currency } = me.organisation.settings;

  if (!eventId) {
    return (
      <div className="flex flex-col gap-6">
        <WizardSteps current="details" />
        <Card>
          <CardHeader>
            <CardTitle>Event details</CardTitle>
            <CardDescription>
              You can change all of this later in the event’s settings.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EventDetailsForm timezone={timezone} submitLabel="Save draft and continue" />
          </CardContent>
        </Card>
      </div>
    );
  }

  const [{ event, counts, canEdit }, ticketTypes, gates] = await Promise.all([
    getEventContext(eventId),
    getTicketTypes(eventId),
    getGates(eventId),
  ]);
  const stepLink = (key: WizardStep) => `/events/new?eventId=${event.id}&step=${key}`;
  const nav = (back: WizardStep, next?: WizardStep) => (
    <div className="flex gap-2">
      <Button asChild variant="outline">
        <Link href={stepLink(back)}>Back</Link>
      </Button>
      {next ? (
        <Button asChild>
          <Link href={stepLink(next)}>Continue</Link>
        </Button>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <WizardSteps current={step} eventId={event.id} />
      {step === 'details' ? (
        <Card>
          <CardHeader>
            <CardTitle>Event details</CardTitle>
          </CardHeader>
          <CardContent>
            <EventDetailsForm
              event={event}
              timezone={timezone}
              next="ticket-types"
              submitLabel="Save and continue"
              disabled={!canEdit}
            />
          </CardContent>
        </Card>
      ) : null}

      {step === 'ticket-types' ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Ticket types</CardTitle>
              <CardDescription>
                One for each kind of ticket. Quotas must fit within the capacity of{' '}
                {event.capacity.toLocaleString()}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TicketTypesManager
                event={event}
                ticketTypes={ticketTypes}
                currency={currency}
                timezone={timezone}
                canEdit={canEdit}
              />
            </CardContent>
          </Card>
          {nav('details', 'gates')}
        </>
      ) : null}

      {step === 'gates' ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Gates</CardTitle>
              <CardDescription>
                Entry points where tickets are sold. An Owner sets up each gate’s POS later on Gates
                &amp; POS: tickets, bands, opening cash and who sells there.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <GatesManager eventId={event.id} gates={gates} cashierNames={{}} canEdit={canEdit} />
            </CardContent>
          </Card>
          {nav('ticket-types', 'review')}
        </>
      ) : null}

      {step === 'review' ? (
        <>
          <EventSummary event={event} counts={counts} timezone={timezone} />
          <Card>
            <CardHeader>
              <CardTitle>
                {event.status === 'draft' ? 'Ready to sell?' : 'Already published'}
              </CardTitle>
              <CardDescription>
                {counts.ticketTypes > 0 && counts.gates > 0
                  ? 'Putting the event on sale makes it available at the gates.'
                  : 'Add at least one ticket type and one gate before putting it on sale.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-start gap-2">
              {event.status === 'draft' ? (
                <PutOnSaleButton
                  eventId={event.id}
                  disabled={!canEdit || counts.ticketTypes === 0 || counts.gates === 0}
                />
              ) : null}
              <Button asChild variant="outline">
                <Link href={`/events/${event.id}/settings`}>
                  {event.status === 'draft' ? 'Keep as draft' : 'Open event settings'}
                </Link>
              </Button>
            </CardContent>
          </Card>
          {nav('gates')}
        </>
      ) : null}
    </div>
  );
}
