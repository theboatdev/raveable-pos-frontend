'use server';

import { ApiError } from '@/lib/api/errors';
import { apiText } from '@/lib/api/server';

export type ExportResult =
  { ok: true; filename: string; text: string } | { ok: false; message: string };

/** Query string from a filter, dropping empty values. */
function query(params: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : '';
}

async function download(path: string): Promise<ExportResult> {
  try {
    return { ok: true, ...(await apiText(path)) };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    throw error;
  }
}

/** Each export is a fixed API path; the browser never chooses what is fetched. */
export async function exportCustomers(filter: Record<string, string | undefined>) {
  return download(`/v1/customers/export${query(filter)}`);
}

export async function exportAttendees(eventId: string, filter: Record<string, string | undefined>) {
  return download(`/v1/events/${encodeURIComponent(eventId)}/attendees/export${query(filter)}`);
}

export async function exportSalesReport(filter: { from?: string; to?: string; eventId?: string }) {
  return download(`/v1/reports/sales${query({ ...filter, format: 'csv' })}`);
}

export async function exportShiftsReport(filter: { from?: string; to?: string; eventId?: string }) {
  return download(`/v1/reports/shifts${query({ ...filter, format: 'csv' })}`);
}
