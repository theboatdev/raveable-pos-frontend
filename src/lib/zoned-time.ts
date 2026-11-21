/**
 * Converts between a wall-clock time in an IANA timezone (what a datetime-local input
 * shows, "2027-01-15T18:00") and a UTC instant. Event times are entered and shown in
 * the organisation's timezone, whatever the browser's timezone is.
 */

const WALL_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function partsIn(utcMs: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

/** Offset of `timeZone` from UTC at that instant, in milliseconds. */
function offsetMs(utcMs: number, timeZone: string): number {
  const p = partsIn(utcMs, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** "2027-01-15T18:00" in Asia/Colombo → "2027-01-15T12:30:00.000Z". Null if malformed. */
export function zonedWallTimeToUtc(wall: string, timeZone: string): string | null {
  const match = WALL_TIME.exec(wall);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const naive = Date.UTC(y!, mo! - 1, d!, h!, mi!);
  const first = naive - offsetMs(naive, timeZone);
  // Around a DST change the offset at the result can differ from the first guess.
  const second = naive - offsetMs(first, timeZone);
  return new Date(second).toISOString();
}

/** "2027-01-15T12:30:00.000Z" → "2027-01-15T18:00" in Asia/Colombo. */
export function utcToZonedWallTime(iso: string, timeZone: string): string {
  const p = partsIn(new Date(iso).getTime(), timeZone);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}
