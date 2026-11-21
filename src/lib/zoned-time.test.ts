import { describe, expect, it } from 'vitest';
import { utcToZonedWallTime, zonedWallTimeToUtc } from './zoned-time';

describe('zoned time', () => {
  it('converts Colombo wall time (UTC+05:30) to UTC and back', () => {
    const utc = zonedWallTimeToUtc('2027-01-15T18:00', 'Asia/Colombo');

    expect(utc).toBe('2027-01-15T12:30:00.000Z');
    expect(utcToZonedWallTime(utc!, 'Asia/Colombo')).toBe('2027-01-15T18:00');
  });

  it('handles daylight saving time', () => {
    expect(zonedWallTimeToUtc('2027-07-01T20:00', 'Europe/London')).toBe(
      '2027-07-01T19:00:00.000Z',
    );
    expect(zonedWallTimeToUtc('2027-01-01T20:00', 'Europe/London')).toBe(
      '2027-01-01T20:00:00.000Z',
    );
  });

  it('crosses midnight', () => {
    expect(zonedWallTimeToUtc('2027-01-15T02:00', 'Asia/Colombo')).toBe('2027-01-14T20:30:00.000Z');
  });

  it('rejects malformed input', () => {
    expect(zonedWallTimeToUtc('15/01/2027 18:00', 'Asia/Colombo')).toBeNull();
  });
});
