'use server';

import { redirect } from 'next/navigation';
import { ApiError, type ActionState, toActionState } from '@/lib/api/errors';
import { api } from '@/lib/api/server';
import type { DiscountPreset, EventStatus, RaveEvent } from '@/lib/api/types';
import { zonedWallTimeToUtc } from '@/lib/zoned-time';
import { attempt, integer, invalid, text } from './helpers';

const eventPath = (eventId: string) => `/v1/events/${encodeURIComponent(eventId)}`;

/** Reads the details form; times are wall-clock in the organisation's timezone. */
function readDetails(form: FormData) {
  const timezone = text(form, 'timezone');
  const startsAt = zonedWallTimeToUtc(text(form, 'startsAt'), timezone);
  const endsAt = zonedWallTimeToUtc(text(form, 'endsAt'), timezone);
  const fieldErrors: Record<string, string> = {};
  if (!startsAt) fieldErrors.startsAt = 'Choose a start date and time';
  if (!endsAt) fieldErrors.endsAt = 'Choose an end date and time';
  return {
    fieldErrors,
    body: {
      name: text(form, 'name'),
      venue: text(form, 'venue'),
      description: text(form, 'description'),
      startsAt,
      endsAt,
      capacity: integer(form, 'capacity'),
    },
  };
}

/**
 * Creates or updates an event from the details form. In the new-event wizard
 * (`next` set), moves on to the next step.
 */
export async function saveEventDetails(_prev: ActionState, form: FormData): Promise<ActionState> {
  const eventId = text(form, 'eventId');
  const next = text(form, 'next');
  const { fieldErrors, body } = readDetails(form);
  if (Object.keys(fieldErrors).length > 0) return invalid(fieldErrors);

  if (!eventId) {
    let created: RaveEvent;
    try {
      ({ event: created } = await api<{ event: RaveEvent }>('/v1/events', {
        method: 'POST',
        body,
      }));
    } catch (error) {
      if (error instanceof ApiError) return toActionState(error);
      throw error;
    }
    redirect(`/events/new?eventId=${created.id}&step=ticket-types`);
  }

  const result = await attempt(
    () => api(eventPath(eventId), { method: 'PATCH', body }),
    'Details saved.',
  );
  if (result.ok && next) redirect(`/events/new?eventId=${eventId}&step=${next}`);
  return result;
}

export async function changeEventStatus(
  eventId: string,
  status: EventStatus,
): Promise<ActionState> {
  return attempt(
    () => api(`${eventPath(eventId)}/status`, { method: 'POST', body: { status } }),
    'Status updated.',
  );
}

export async function deleteEvent(eventId: string): Promise<ActionState> {
  try {
    await api(eventPath(eventId), { method: 'DELETE' });
  } catch (error) {
    if (error instanceof ApiError) return toActionState(error);
    throw error;
  }
  redirect('/events');
}

export async function saveStaff(
  eventId: string,
  staff: { managerIds: string[] },
): Promise<ActionState> {
  return attempt(
    () => api(`${eventPath(eventId)}/staff`, { method: 'PUT', body: staff }),
    'Staff assignments saved.',
  );
}

export async function saveDiscountPresets(
  eventId: string,
  presets: (Omit<DiscountPreset, 'id'> & { id?: string })[],
): Promise<ActionState> {
  return attempt(
    () => api(`${eventPath(eventId)}/discount-presets`, { method: 'PUT', body: { presets } }),
    'Discount presets saved.',
  );
}
