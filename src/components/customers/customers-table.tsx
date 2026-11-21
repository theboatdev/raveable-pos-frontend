import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Customer } from '@/lib/api/types';
import { formatDateTime, formatMoney } from '@/lib/format';

export function CustomersTable({
  rows,
  currency,
  timezone,
  eventColumns,
}: {
  rows: { customer: Customer; atEvent?: { ticketCount: number; spentMinor: number } }[];
  currency: string;
  timezone: string;
  /** Attendees: what they bought at this event, instead of across events. */
  eventColumns?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No customers match. Customers are added when a sale at the POS includes their details.
      </p>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Phone</TableHead>
          <TableHead>Email</TableHead>
          {eventColumns ? (
            <>
              <TableHead className="text-right">Tickets here</TableHead>
              <TableHead className="text-right">Spent here</TableHead>
            </>
          ) : (
            <>
              <TableHead className="text-right">Events</TableHead>
              <TableHead className="text-right">Spent</TableHead>
            </>
          )}
          <TableHead>Last purchase</TableHead>
          <TableHead>Marketing</TableHead>
          <TableHead>Tags</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ customer, atEvent }) => (
          <TableRow key={customer.id}>
            <TableCell className="font-medium">
              <Link href={`/customers/${customer.id}`} className="hover:underline">
                {customer.name ?? 'No name'}
              </Link>
            </TableCell>
            <TableCell className="font-mono text-sm">{customer.phone ?? '—'}</TableCell>
            <TableCell className="text-sm">{customer.email ?? '—'}</TableCell>
            {eventColumns ? (
              <>
                <TableCell className="text-right tabular-nums">
                  {atEvent?.ticketCount ?? 0}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(atEvent?.spentMinor ?? 0, currency)}
                </TableCell>
              </>
            ) : (
              <>
                <TableCell className="text-right tabular-nums">
                  {customer.eventIds.length}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(customer.totalSpentMinor, currency)}
                </TableCell>
              </>
            )}
            <TableCell className="text-sm text-muted-foreground">
              {customer.lastPurchaseAt ? formatDateTime(customer.lastPurchaseAt, timezone) : '—'}
            </TableCell>
            <TableCell>
              {customer.consent.marketing ? (
                <Badge variant="outline">Yes</Badge>
              ) : (
                <span className="text-sm text-muted-foreground">No</span>
              )}
            </TableCell>
            <TableCell>
              <span className="flex flex-wrap gap-1">
                {customer.tags.map((tag) => (
                  <Badge key={tag} variant="secondary">
                    {tag}
                  </Badge>
                ))}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
