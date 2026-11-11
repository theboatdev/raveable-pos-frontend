'use client';

import { CalendarDays, Check, ChevronsUpDown } from 'lucide-react';
import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';

/**
 * Jump between events without leaving the event level.
 * Milestone 2 replaces the placeholder list with GET /v1/events (status-filtered,
 * only events the user may access).
 */
export function EventSwitcher({ eventId }: { eventId: string }) {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" tooltip="Switch event">
              <CalendarDays />
              <span className="flex flex-col text-left leading-tight">
                <span className="text-xs text-muted-foreground">Event</span>
                <span className="truncate font-medium">{eventId}</span>
              </span>
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel>Switch event</DropdownMenuLabel>
            <DropdownMenuItem disabled>
              <Check />
              <span className="truncate">{eventId}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/events">All events</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
