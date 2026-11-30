import { describe, expect, it } from 'vitest';
import { buildBreadcrumbs, eventNav, getNavContext } from './navigation';

describe('getNavContext', () => {
  it('treats organisation pages as organisation level', () => {
    expect(getNavContext('/dashboard')).toEqual({ level: 'organisation', active: 'dashboard' });
    expect(getNavContext('/customers/cus_1')).toEqual({
      level: 'organisation',
      active: 'customers',
    });
  });

  it('keeps /events and /events/new at organisation level', () => {
    expect(getNavContext('/events')).toEqual({ level: 'organisation', active: 'events' });
    expect(getNavContext('/events/new')).toEqual({ level: 'organisation', active: 'events' });
  });

  it('switches to event level inside /events/[eventId]', () => {
    expect(getNavContext('/events/evt_42/gates')).toEqual({
      level: 'event',
      eventId: 'evt_42',
      active: 'gates',
    });
  });
});

describe('eventNav', () => {
  it('builds every event section URL from the brief', () => {
    expect(eventNav('evt_42').map((item) => item.href)).toEqual([
      '/events/evt_42/overview',
      '/events/evt_42/ticket-types',
      '/events/evt_42/gates',
      '/events/evt_42/orders',
      '/events/evt_42/shifts',
      '/events/evt_42/expenses',
      '/events/evt_42/attendees',
      '/events/evt_42/settings',
    ]);
  });
});

describe('buildBreadcrumbs', () => {
  it('shows Organisation › Events › Event › Section inside an event', () => {
    const crumbs = buildBreadcrumbs('/events/evt_42/orders', {
      organisation: 'Colombo Live',
      eventName: 'Sunset Fest',
    });
    expect(crumbs.map((crumb) => crumb.label)).toEqual([
      'Colombo Live',
      'Events',
      'Sunset Fest',
      'Orders',
    ]);
    expect(crumbs[2]?.href).toBe('/events/evt_42/overview');
  });

  it('shows a short trail at organisation level', () => {
    expect(buildBreadcrumbs('/team').map((crumb) => crumb.label)).toEqual(['Organisation', 'Team']);
  });
});
