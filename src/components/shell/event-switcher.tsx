'use client';

import { CalendarDays, Check, ChevronsUpDown, Plus } from 'lucide-react';
import Link from 'next/link';
import { StatusBadge } from '@/components/status-badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import type { ShellData } from '@/lib/api/server';

/**
 * Jump between events without leaving the event level. Lists the events from
 * GET /v1/events: only those the user may access. `events` is null while loading.
 */
export function EventSwitcher({
  eventId,
  events,
}: {
  eventId: string;
  events: ShellData['events'] | null;
}) {
  const current = events?.find((event) => event.id === eventId);
  const others = events?.filter((event) => event.status !== 'closed' || event.id === eventId);

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              tooltip="Switch event"
              className="group-data-[collapsible=icon]:p-2!"
            >
              <CalendarDays />
              <span className="flex min-w-0 flex-col text-left leading-tight group-data-[collapsible=icon]:hidden">
                <span className="text-xs text-muted-foreground">Event</span>
                <span className="truncate font-medium">
                  {current?.name ?? (events ? 'Unknown event' : 'Loading…')}
                </span>
              </span>
              <ChevronsUpDown className="ml-auto group-data-[collapsible=icon]:hidden" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            <DropdownMenuLabel>Switch event</DropdownMenuLabel>
            {others?.length ? (
              others.map((event) => (
                <DropdownMenuItem key={event.id} asChild>
                  <Link href={`/events/${event.id}/overview`} className="flex items-center gap-2">
                    <Check className={event.id === eventId ? 'opacity-100' : 'opacity-0'} />
                    <span className="flex-1 truncate">{event.name}</span>
                    <StatusBadge status={event.status} />
                  </Link>
                </DropdownMenuItem>
              ))
            ) : (
              <DropdownMenuItem disabled>No other events</DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/events">All events</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/events/new">
                <Plus />
                New event
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
