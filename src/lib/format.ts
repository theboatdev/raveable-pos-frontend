import type { EventStatus, Role } from '@/lib/api/types';

export const STATUS_LABELS: Record<EventStatus, string> = {
  draft: 'Draft',
  on_sale: 'On sale',
  live: 'Live',
  closed: 'Closed',
};

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  event_manager: 'Event Manager',
  cashier: 'Cashier',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  owner: 'Everything, including settings and team',
  event_manager: 'Runs the events they are assigned to',
  cashier: 'Sells at the gates they are assigned to',
};

/** Digits after the decimal point for a currency (LKR 2, JPY 0). */
export function currencyDigits(currency: string): number {
  return (
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  );
}

/** 250000 LKR minor units → "LKR 2,500.00". */
export function formatMoney(minor: number, currency: string): string {
  const digits = currencyDigits(currency);
  return new Intl.NumberFormat('en', {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
  }).format(minor / 10 ** digits);
}

/** Minor units → the plain number a form shows, for example 250000 → "2500.00". */
export function minorToInput(minor: number, currency: string): string {
  const digits = currencyDigits(currency);
  return (minor / 10 ** digits).toFixed(digits);
}

/**
 * "2,500.5" → 250050 for a two-digit currency. Parsed as text, so no floating-point
 * rounding. Null if it is not a non-negative amount with at most the currency's digits.
 */
export function parseMoney(input: string, currency: string): number | null {
  const digits = currencyDigits(currency);
  const cleaned = input.replaceAll(',', '').trim();
  const match = /^(\d+)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) return null;
  const [, whole, fraction = ''] = match;
  if (fraction.length > digits) return null;
  return Number(whole) * 10 ** digits + Number(fraction.padEnd(digits, '0') || '0');
}

/** "15 Jan 2027, 18:00 – 23:30" in the organisation's timezone. */
export function formatDateRange(startIso: string, endIso: string, timeZone: string): string {
  const format = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  });
  return format.formatRange(new Date(startIso), new Date(endIso));
}

export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(iso));
}

/** How each payment method is named on screens, receipts and reports. */
export const PAYMENT_LABEL = {
  cash: 'Cash',
  card: 'Card',
  bank_transfer: 'Bank transfer',
} as const;
