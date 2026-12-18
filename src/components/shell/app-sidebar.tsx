'use client';

import { OrgSwitcher, UserMenu } from '@/components/clerk-widgets';
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  ChartColumn,
  Contact,
  DoorOpen,
  LayoutDashboard,
  Receipt,
  Settings,
  Ticket,
  UserCog,
  Users,
  HandCoins,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import { EventSwitcher } from '@/components/shell/event-switcher';
import { Skeleton } from '@/components/ui/skeleton';
import type { ShellData } from '@/lib/api/server';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar';
import {
  ORG_NAV,
  eventNav,
  getNavContext,
  type EventNavKey,
  type NavItem,
  type OrgNavKey,
} from '@/lib/navigation';

const ORG_ICONS: Record<OrgNavKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  events: CalendarDays,
  customers: Users,
  reports: ChartColumn,
  team: UserCog,
  settings: Settings,
};

const EVENT_ICONS: Record<EventNavKey, LucideIcon> = {
  overview: Activity,
  'ticket-types': Ticket,
  gates: DoorOpen,
  orders: Receipt,
  shifts: Wallet,
  expenses: HandCoins,
  attendees: Contact,
  settings: Settings,
};

function NavMenu<K extends string>({
  items,
  icons,
  active,
}: {
  items: readonly NavItem<K>[];
  icons: Record<K, LucideIcon>;
  active: K | null;
}) {
  return (
    <SidebarMenu>
      {items.map((item) => {
        const Icon: LucideIcon = icons[item.key];
        return (
          <SidebarMenuItem key={item.key}>
            <SidebarMenuButton asChild isActive={item.key === active} tooltip={item.title}>
              <Link href={item.href}>
                <Icon />
                <span>{item.title}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

/** Reads the URL, so it renders inside <Suspense> (cacheComponents prerenders the rest). */
function SidebarNav({ shell }: { shell: ShellData | null }) {
  const pathname = usePathname();
  const context = getNavContext(pathname);

  if (context.level === 'event') {
    return (
      <>
        <SidebarGroup>
          <EventSwitcher eventId={context.eventId} events={shell?.events ?? null} />
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="All events">
                <Link href="/events">
                  <ArrowLeft />
                  <span>All events</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Event</SidebarGroupLabel>
          <SidebarGroupContent>
            <NavMenu
              items={eventNav(context.eventId)}
              icons={EVENT_ICONS}
              active={context.active}
            />
          </SidebarGroupContent>
        </SidebarGroup>
      </>
    );
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Organisation</SidebarGroupLabel>
      <SidebarGroupContent>
        <NavMenu items={ORG_NAV} icons={ORG_ICONS} active={context.active} />
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

/** Deterministic widths: SidebarMenuSkeleton uses Math.random(), which blocks prerendering. */
function SidebarNavSkeleton() {
  return (
    <SidebarGroup>
      <SidebarMenu>
        {ORG_NAV.map((item) => (
          <SidebarMenuItem key={item.key} className="flex h-8 items-center gap-2 px-2">
            <Skeleton className="size-4 rounded-md" />
            <Skeleton className="h-4 w-3/4" />
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}

/**
 * One sidebar, two menus: the organisation menu everywhere, the event menu
 * (with event switcher) inside /events/[eventId]/*. `shell` is null while it loads
 * or when the API is unreachable.
 */
export function AppSidebar({ shell }: { shell: ShellData | null }) {
  // Collapsed to icons, the rail is 3rem wide: show only the logo and the avatar.
  const { state, isMobile } = useSidebar();
  const collapsed = state === 'collapsed' && !isMobile;
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="overflow-hidden">
        <OrgSwitcher
          key={collapsed ? 'icon' : 'full'}
          appearance={
            collapsed
              ? {
                  elements: {
                    organizationSwitcherTrigger: { padding: 6, gap: 0 },
                    organizationPreviewTextContainer: { display: 'none' },
                    organizationSwitcherTriggerIcon: { display: 'none' },
                  },
                }
              : undefined
          }
          hidePersonal
          afterCreateOrganizationUrl="/dashboard"
          afterSelectOrganizationUrl="/dashboard"
        />
      </SidebarHeader>
      <SidebarContent>
        <Suspense fallback={<SidebarNavSkeleton />}>
          <SidebarNav shell={shell} />
        </Suspense>
      </SidebarContent>
      <SidebarFooter className="overflow-hidden">
        <UserMenu key={collapsed ? 'icon' : 'full'} showName={!collapsed} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
