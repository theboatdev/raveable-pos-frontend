/**
 * Navigation model for the organiser panel (docs/02-information-architecture.md).
 * Two levels: ORGANISATION (spans events) and EVENT (scoped to one event).
 * Pure functions only, so they are unit-tested without a browser.
 */

export type OrgNavKey = 'dashboard' | 'events' | 'customers' | 'reports' | 'team' | 'settings';
export type EventNavKey =
  | 'overview'
  | 'ticket-types'
  | 'gates'
  | 'orders'
  | 'shifts'
  | 'expenses'
  | 'attendees'
  | 'settings';

export interface NavItem<K extends string = string> {
  key: K;
  title: string;
  href: string;
}

export const ORG_NAV: readonly NavItem<OrgNavKey>[] = [
  { key: 'dashboard', title: 'Dashboard', href: '/dashboard' },
  { key: 'events', title: 'Events', href: '/events' },
  { key: 'customers', title: 'Customers', href: '/customers' },
  { key: 'reports', title: 'Reports', href: '/reports' },
  { key: 'team', title: 'Team', href: '/team' },
  { key: 'settings', title: 'Settings', href: '/settings' },
];

const EVENT_SECTIONS: readonly { key: EventNavKey; title: string }[] = [
  { key: 'overview', title: 'Overview' },
  { key: 'ticket-types', title: 'Ticket types' },
  { key: 'gates', title: 'Gates & POS' },
  { key: 'orders', title: 'Orders' },
  { key: 'shifts', title: 'Shifts & cash-up' },
  { key: 'expenses', title: 'Expenses' },
  { key: 'attendees', title: 'Attendees' },
  { key: 'settings', title: 'Settings' },
];

export function eventNav(eventId: string): NavItem<EventNavKey>[] {
  const id = encodeURIComponent(eventId);
  return EVENT_SECTIONS.map(({ key, title }) => ({
    key,
    title,
    href: `/events/${id}/${key}`,
  }));
}

/** Path segments under /events that are org-level pages, not event ids. */
const RESERVED_EVENT_SEGMENTS = new Set(['new']);

export type NavContext =
  | { level: 'organisation'; active: OrgNavKey | null }
  | { level: 'event'; eventId: string; active: EventNavKey | null };

function segmentsOf(pathname: string): string[] {
  return pathname.split('?')[0]!.split('/').filter(Boolean);
}

export function getNavContext(pathname: string): NavContext {
  const [first, second, third] = segmentsOf(pathname);

  if (first === 'events' && second && !RESERVED_EVENT_SEGMENTS.has(second)) {
    const active = EVENT_SECTIONS.find((section) => section.key === third)?.key ?? null;
    return { level: 'event', eventId: decodeURIComponent(second), active };
  }

  const active = ORG_NAV.find((item) => item.key === first)?.key ?? null;
  return { level: 'organisation', active };
}

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * Breadcrumb trail. Inside an event it is always
 * Organisation › Events › <event name> › <section>, so the user can tell
 * which level they are on.
 */
export function buildBreadcrumbs(
  pathname: string,
  labels: { organisation?: string; eventName?: string } = {},
): Crumb[] {
  const organisation: Crumb = { label: labels.organisation ?? 'Organisation', href: '/dashboard' };
  const context = getNavContext(pathname);

  if (context.level === 'event') {
    const sections = eventNav(context.eventId);
    const overviewHref = sections[0]!.href;
    const section = sections.find((item) => item.key === context.active);
    const trail: Crumb[] = [
      organisation,
      { label: 'Events', href: '/events' },
      { label: labels.eventName ?? 'Event', href: overviewHref },
    ];
    if (section) trail.push({ label: section.title });
    return trail;
  }

  const [first, second] = segmentsOf(pathname);
  const item = ORG_NAV.find((nav) => nav.key === first);
  if (!item) return [organisation];
  if (first === 'events' && second === 'new') {
    return [organisation, { label: 'Events', href: '/events' }, { label: 'New event' }];
  }
  if (first === 'customers' && second) {
    return [organisation, { label: 'Customers', href: '/customers' }, { label: 'Customer' }];
  }
  return [organisation, { label: item.title }];
}
