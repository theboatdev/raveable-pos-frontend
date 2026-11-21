import { describe, expect, it } from 'vitest';
import { generateTicketCode, generateTicketCodes, orderRef } from './codes';

describe('ticket codes', () => {
  it('uses the unambiguous alphabet only', () => {
    for (const code of generateTicketCodes(200)) expect(code).toMatch(/^[A-HJKMNP-Z2-9]{10}$/);
  });

  it('skips values that would bias the alphabet', () => {
    const values = [0xffff_ffff, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const code = generateTicketCode((buffer) => {
      buffer[0] = values.shift()!;
      return buffer;
    });

    expect(code).toBe('ABCDEFGHJK');
  });

  it('derives the receipt reference from the order id', () => {
    expect(orderRef('3f2a9c1b-0d4e-4b7a-9c3d-2e1f0a9b8c7d')).toBe('3F2A9C1B');
  });
});
