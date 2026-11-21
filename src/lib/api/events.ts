import 'server-only';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ApiError } from './errors';
import { api, getMe } from './server';
import type { Gate, Member, Order, RaveEvent, TicketType } from './types';
import { can } from '@/lib/permissions';

const path = (eventId: string) => `/v1/events/${encodeURIComponent(eventId)}`;

/** An event the user may access, or the not-found page. Fetched once per request. */
export const getEvent = cache(async (eventId: string) => {
  try {
    return await api<{ event: RaveEvent; counts: { ticketTypes: number; gates: number } }>(
      path(eventId),
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export const getTicketTypes = cache(
  async (eventId: string) =>
    (await api<{ ticketTypes: TicketType[] }>(`${path(eventId)}/ticket-types`)).ticketTypes,
);

export const getGates = cache(
  async (eventId: string) => (await api<{ gates: Gate[] }>(`${path(eventId)}/gates`)).gates,
);

export async function getOrders(eventId: string, status?: string) {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return (await api<{ orders: Order[] }>(`${path(eventId)}/orders${query}`)).orders;
}

/** Team members, or an empty list for roles that cannot read the team. */
export const getMembersIfAllowed = cache(async () => {
  const me = await getMe();
  if (!can(me, 'team.read')) return [] as Member[];
  return (await api<{ members: Member[] }>('/v1/team/members')).members;
});

/** Everything an event page needs to decide what the user can do. */
export async function getEventContext(eventId: string) {
  const [me, { event, counts }] = await Promise.all([getMe(), getEvent(eventId)]);
  return {
    me,
    event,
    counts,
    currency: me.organisation.settings.currency,
    timezone: me.organisation.settings.timezone,
    canEdit: can(me, 'events.manage') && event.status !== 'closed',
  };
}
