import { CalendarDays, DoorOpen, MapPin, Ticket } from 'lucide-react';
import Link from 'next/link';
import { StatusBadge } from '@/components/status-badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { RaveEvent } from '@/lib/api/types';
import { formatDateRange } from '@/lib/format';
import { CapacityBar } from './capacity-bar';

/** The essentials of an event, with links to set up what is missing. */
export function EventSummary({
  event,
  counts,
  timezone,
}: {
  event: RaveEvent;
  counts: { ticketTypes: number; gates: number };
  timezone: string;
}) {
  const base = `/events/${event.id}`;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {event.name} <StatusBadge status={event.status} />
        </CardTitle>
        {event.description ? <CardDescription>{event.description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="flex flex-col gap-2 text-sm">
          <li className="flex items-center gap-2">
            <CalendarDays className="size-4 text-muted-foreground" />
            {formatDateRange(event.startsAt, event.endsAt, timezone)}
          </li>
          <li className="flex items-center gap-2">
            <MapPin className="size-4 text-muted-foreground" />
            {event.venue || 'No venue set'}
          </li>
          <li className="flex items-center gap-2">
            <Ticket className="size-4 text-muted-foreground" />
            <Link href={`${base}/ticket-types`} className="hover:underline">
              {counts.ticketTypes} {counts.ticketTypes === 1 ? 'ticket type' : 'ticket types'}
            </Link>
          </li>
          <li className="flex items-center gap-2">
            <DoorOpen className="size-4 text-muted-foreground" />
            <Link href={`${base}/gates`} className="hover:underline">
              {counts.gates} {counts.gates === 1 ? 'gate' : 'gates'}
            </Link>
          </li>
        </ul>
        <CapacityBar allocated={event.allocatedQuota} capacity={event.capacity} />
      </CardContent>
    </Card>
  );
}
