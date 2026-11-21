import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { ApiError } from './errors';
import type { ApiErrorBody, Me, RaveEvent } from './types';

const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
}

/**
 * Calls the API as the signed-in user, sending the Clerk session token. The API picks
 * the organisation from the token, never from anything we send.
 *
 * Reads the request (session), so callers render inside <Suspense> or run in a
 * Server Action.
 */
export async function api<T>(path: string, { method = 'GET', body }: RequestOptions = {}) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) redirect('/sign-in');

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(503, 'API_UNREACHABLE', 'Could not reach the Raveable API. Is it running?');
  }

  if (response.status === 204) return undefined as T;
  const json = (await response.json().catch(() => null)) as (T & ApiErrorBody) | null;
  if (response.ok) return json as T;

  const error = json?.error;
  if (error?.code === 'NO_ACTIVE_ORGANISATION') redirect('/onboarding');
  if (error?.code === 'TENANT_SUSPENDED') redirect('/suspended');
  if (error?.code === 'TENANT_DELETED') redirect('/organisation-deleted');
  if (error?.code === 'PLATFORM_STAFF_ACCOUNT') redirect('/staff-account');
  if (response.status === 401) redirect('/sign-in');
  throw new ApiError(
    response.status,
    error?.code ?? 'UNKNOWN',
    error?.message ?? `Request failed with status ${response.status}.`,
    error?.details,
    error?.requestId,
  );
}

/** Like api(), for endpoints that answer with a file (CSV exports). */
export async function apiText(path: string) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) redirect('/sign-in');
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(503, 'API_UNREACHABLE', 'Could not reach the Raveable API. Is it running?');
  }
  if (!response.ok) {
    const json = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(
      response.status,
      json?.error.code ?? 'UNKNOWN',
      json?.error.message ?? `Request failed with status ${response.status}.`,
      json?.error.details,
      json?.error.requestId,
    );
  }
  const disposition = response.headers.get('content-disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'export.csv';
  return { filename, text: await response.text() };
}

/**
 * Sends Raveable staff accounts to /staff-account, even before they have an organisation:
 * staff cannot use the organiser app (backend ADR-0011), and the API says so first.
 * Anything else (no organisation yet, API down) is left to the page.
 */
export async function redirectStaffAccounts() {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return;
  const response = await fetch(`${API_URL}/v1/me`, {
    headers: { authorization: `Bearer ${token}` },
    cache: 'no-store',
  }).catch(() => null);
  const json = (await response?.json().catch(() => null)) as ApiErrorBody | null;
  if (json?.error?.code === 'PLATFORM_STAFF_ACCOUNT') redirect('/staff-account');
}

/** The caller's role, permissions and organisation. Fetched once per request. */
export const getMe = cache(() => api<Me>('/v1/me'));

/**
 * What the sidebar and breadcrumbs need: organisation name and the events the user
 * can switch between. Null if the API is down, so the shell still renders.
 */
export const getShellData = cache(async () => {
  try {
    const [me, { events }] = await Promise.all([
      getMe(),
      api<{ events: RaveEvent[] }>('/v1/events'),
    ]);
    return {
      organisationName: me.organisation.name,
      events: events.map(({ id, name, status }) => ({ id, name, status })),
    };
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
});

export type ShellData = NonNullable<Awaited<ReturnType<typeof getShellData>>>;
