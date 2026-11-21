/** Same alphabet as backend src/domain/tokens.js: no 0/O or 1/I/L. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * Ticket codes are made on the device, so a receipt can list them even offline.
 * 10 characters from 31 gives about 49 bits: collisions are not a practical concern,
 * and the API's unique index catches one anyway.
 */
export function generateTicketCode(
  random: (buffer: Uint32Array) => Uint32Array = (b) => crypto.getRandomValues(b),
): string {
  const limit = Math.floor(0x1_0000_0000 / CODE_ALPHABET.length) * CODE_ALPHABET.length;
  let code = '';
  const buffer = new Uint32Array(1);
  while (code.length < 10) {
    const value = random(buffer)[0]!;
    if (value < limit) code += CODE_ALPHABET[value % CODE_ALPHABET.length];
  }
  return code;
}

export const generateTicketCodes = (count: number) =>
  Array.from({ length: count }, () => generateTicketCode());

/** The short reference printed on receipts, the same as the API's `ref`. */
export const orderRef = (clientOrderId: string) =>
  clientOrderId.replaceAll('-', '').slice(0, 8).toUpperCase();
