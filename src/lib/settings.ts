/** Currencies the API accepts (backend src/routes/organisation.js). */
export const CURRENCIES = ['LKR', 'USD', 'EUR', 'GBP', 'INR', 'AUD', 'SGD', 'AED', 'MVR'] as const;

/** IANA timezones for the settings picker, always including the current value. */
export function timezoneOptions(current: string): string[] {
  const zones = new Set(Intl.supportedValuesOf('timeZone'));
  zones.add(current);
  return [...zones].sort();
}
