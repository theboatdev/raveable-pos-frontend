'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmAction } from '@/components/confirm-action';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { deleteTicketType } from '@/lib/actions/ticket-types';
import type { RaveEvent, TicketType } from '@/lib/api/types';
import { formatDateTime, formatMoney } from '@/lib/format';
import { CapacityBar } from './capacity-bar';
import { TicketTypeDialog } from './ticket-type-dialog';

/** Ticket types of one event: list, add, edit, delete. Quotas must fit capacity. */
export function TicketTypesManager({
  event,
  ticketTypes,
  currency,
  timezone,
  canEdit,
}: {
  event: RaveEvent;
  ticketTypes: TicketType[];
  currency: string;
  timezone: string;
  canEdit: boolean;
}) {
  const remaining = event.capacity - event.allocatedQuota;
  const shared = { eventId: event.id, currency, timezone, remaining };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <CapacityBar allocated={event.allocatedQuota} capacity={event.capacity} />
        {canEdit ? (
          <TicketTypeDialog
            {...shared}
            trigger={
              <Button disabled={remaining <= 0}>
                <Plus />
                Add ticket type
              </Button>
            }
          />
        ) : null}
      </div>

      {ticketTypes.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No ticket types yet. Add one for each kind of ticket, for example General or VIP.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Sold / quota</TableHead>
              <TableHead>Sales window</TableHead>
              <TableHead className="text-right">Allocated to gates</TableHead>
              {canEdit ? (
                <TableHead className="sticky right-0 w-20 bg-background shadow-[-8px_0_8px_-8px_rgb(0_0_0/0.15)] md:static md:shadow-none" />
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {ticketTypes.map((ticketType) => (
              <TableRow key={ticketType.id}>
                <TableCell className="font-medium">{ticketType.name}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(ticketType.priceMinor, currency)}
                </TableCell>
                <TableCell
                  className={`text-right tabular-nums ${ticketType.sold > ticketType.quota ? 'text-destructive' : ''}`}
                >
                  {ticketType.sold.toLocaleString()} / {ticketType.quota.toLocaleString()}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {ticketType.salesStartAt
                    ? formatDateTime(ticketType.salesStartAt, timezone)
                    : 'Now'}
                  {' → '}
                  {ticketType.salesEndAt
                    ? formatDateTime(ticketType.salesEndAt, timezone)
                    : 'Event end'}
                </TableCell>
                <TableCell
                  className={`text-right text-sm tabular-nums ${ticketType.allocated === 0 ? 'text-muted-foreground' : ''}`}
                >
                  {ticketType.allocated === 0
                    ? 'Not yet'
                    : `${ticketType.allocated.toLocaleString()} / ${ticketType.quota.toLocaleString()}`}
                </TableCell>
                {canEdit ? (
                  <TableCell className="sticky right-0 bg-background shadow-[-8px_0_8px_-8px_rgb(0_0_0/0.15)] md:static md:shadow-none">
                    <div className="flex justify-end gap-1">
                      <TicketTypeDialog
                        {...shared}
                        ticketType={ticketType}
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${ticketType.name}`}
                          >
                            <Pencil />
                          </Button>
                        }
                      />
                      <ConfirmAction
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete ${ticketType.name}`}
                          >
                            <Trash2 />
                          </Button>
                        }
                        title={`Delete ${ticketType.name}?`}
                        description={
                          ticketType.sold > 0
                            ? 'Tickets of this type have been sold, so it cannot be deleted. Lower its quota instead.'
                            : "Its quota goes back to the event's capacity."
                        }
                        confirmLabel="Delete"
                        action={() => deleteTicketType(event.id, ticketType.id)}
                      />
                    </div>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
