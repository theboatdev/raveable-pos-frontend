import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PosController, withPending } from './controller';
import type { OrderPayload, PosSession } from './types';

const API = 'http://api.test';
const DRAWER_ID = '11111111-1111-4111-8111-111111111111';

type Drawer = NonNullable<PosSession['openShift']>;

/** The cashier's own drawer as the API reports it: the Owner's float counted, nothing sold. */
function drawer(overrides: Partial<Drawer> = {}): Drawer {
  return {
    id: DRAWER_ID,
    openedBy: 'user_cashier',
    openedAt: '2027-01-15T09:00:00.000Z',
    endedAt: null,
    openingFloatMinor: 100000,
    openingCountedMinor: 100000,
    openingVarianceMinor: 0,
    openNote: null,
    orderCount: 0,
    ticketCount: 0,
    cashSalesMinor: 0,
    cardSalesMinor: 0,
    transferSalesMinor: 0,
    expectedCashMinor: 100000,
    bandsIssued: 10,
    bandsUsed: 0,
    expectedBandsLeft: 10,
    countedBandsLeft: null,
    summary: {
      byTicketType: [],
      cash: { orderCount: 0, totalMinor: 0 },
      card: { orderCount: 0, totalMinor: 0 },
      bankTransfer: { orderCount: 0, totalMinor: 0 },
      discountMinor: 0,
      offlineCount: 0,
      reversed: {},
      cashReversedMinor: 0,
      pendingReversals: 0,
    },
    ...overrides,
  };
}

function session(gateId: string, openShift: Drawer | null, remaining = 10): PosSession {
  return {
    gate: { id: gateId, name: 'Main' },
    pos: { bandsIssued: 10, bandsUsed: 0, bandsLeft: 10, openingFloatMinor: 100000 },
    event: {
      id: 'event_1',
      name: 'Sunset Sessions',
      status: 'on_sale',
      selling: true,
      startsAt: '2027-01-15T12:30:00.000Z',
      endsAt: '2027-01-15T18:00:00.000Z',
    },
    organisation: {
      name: 'Island Beats',
      currency: 'LKR',
      timezone: 'Asia/Colombo',
      tax: { name: 'VAT', ratePercent: 0, pricesIncludeTax: true },
      phoneCountryCode: '94',
      bankAccount: null,
    },
    ticketTypes: [
      {
        id: 'ga',
        name: 'General',
        priceMinor: 250000,
        allocated: 10,
        sold: 10 - remaining,
        remaining,
        salesStartAt: null,
        salesEndAt: null,
      },
    ],
    discountPresets: [],
    user: { userId: 'user_cashier', role: 'cashier', canApprove: false },
    serverTime: new Date().toISOString(),
    offlineLimitHours: 24,
    openShift,
    endedShift: null,
    gateDrawersOpen: openShift ? 1 : 0,
  };
}

/**
 * A stand-in for the gate POS API: the signed-in person's own drawer (one tray per
 * cashier), orders saved by clientOrderId, and a connection that can drop.
 */
function fakeApi(gateId: string) {
  const api = {
    reachable: true,
    /** Answer every call with this 403 error code (not attached, suspended, …). */
    refuseWith: null as string | null,
    /** Save the next order, then fail as if the response was lost. */
    loseNextResponse: false,
    orders: new Map<string, OrderPayload>(),
    /** Every call that changed something, in order: what the API saw. */
    calls: [] as string[],
    /** Who the API sees signed in: the session shows only their drawers. */
    signedIn: 'user_cashier',
    openShift: null as Drawer | null,
    /** A drawer after End shift, waiting to be counted: its cashier opens no other meanwhile. */
    ended: null as Drawer | null,
    /** Bodies of the calls that opened (or tried to open), ended and counted drawers. */
    openBodies: [] as unknown[],
    endBodies: [] as unknown[],
    closeBodies: [] as unknown[],
    /** Customers in the CRM, by E.164 number. */
    customers: new Map<string, { id: string; name: string }>(),
    /** The PIN the API accepts from the signed-in manager. */
    managerPin: '2580',
    /** Bodies of void and refund calls, by order id. */
    reversals: new Map<string, unknown>(),
  };
  const base = `/v1/pos/gates/${gateId}`;
  const respond = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (!api.reachable) throw new TypeError('fetch failed');
      if (api.refuseWith) {
        return respond(403, { error: { code: api.refuseWith, message: 'Refused.' } });
      }
      const path = new URL(url).pathname;
      if (path === `${base}/session`) {
        const mine = (d: Drawer | null) => (d?.openedBy === api.signedIn ? d : null);
        return respond(200, {
          ...session(gateId, mine(api.openShift)),
          user: { userId: api.signedIn, role: 'cashier', canApprove: false },
          endedShift: mine(api.ended),
          gateDrawersOpen: api.openShift ? 1 : 0,
        });
      }
      if (path === `${base}/shifts` && init.method === 'POST') {
        api.openBodies.push(JSON.parse(String(init.body)));
        if (api.ended?.openedBy === api.signedIn) {
          return respond(409, {
            error: { code: 'DRAWER_NOT_COUNTED', message: 'Count your last drawer first.' },
          });
        }
        const created = api.openShift === null;
        api.openShift ??= drawer({ openedBy: api.signedIn });
        if (created) api.calls.push('open');
        return respond(created ? 201 : 200, { shift: api.openShift });
      }
      if (path.startsWith(`${base}/shifts/`) && path.endsWith('/end')) {
        const body = JSON.parse(String(init.body)) as { endedAt: string };
        api.calls.push(`end ${path.split('/')[6]}`);
        api.endBodies.push(body);
        if (api.openShift) api.ended = { ...api.openShift, endedAt: body.endedAt };
        api.openShift = null;
        return respond(200, { shift: api.ended });
      }
      if (path.startsWith(`${base}/shifts/`) && path.endsWith('/close')) {
        api.calls.push(`close ${path.split('/')[6]}`);
        api.closeBodies.push(JSON.parse(String(init.body)));
        api.ended = null;
        return respond(200, { shift: {} });
      }
      if (path === `${base}/orders` && init.method === 'POST') {
        const payload = JSON.parse(String(init.body)) as OrderPayload;
        const duplicate = api.orders.has(payload.clientOrderId);
        api.calls.push(`order ${payload.shiftId}`);
        if (!duplicate) api.orders.set(payload.clientOrderId, payload);
        if (api.loseNextResponse) {
          api.loseNextResponse = false;
          throw new TypeError('connection reset');
        }
        return respond(duplicate ? 200 : 201, {
          order: { id: `order_${payload.clientOrderId}` },
          duplicate,
        });
      }
      if (path === `${base}/customers`) {
        const phone = new URL(url).searchParams.get('phone')!;
        const customer = api.customers.get(phone);
        return respond(200, {
          phone,
          customer: customer
            ? {
                ...customer,
                phone,
                emailHint: null,
                marketingConsent: false,
                orderCount: 2,
                eventCount: 1,
                lastPurchaseAt: null,
              }
            : null,
        });
      }
      const reversal = new RegExp(`^${base}/orders/([^/]+)/reversal$`).exec(path);
      if (reversal && init.method === 'POST') {
        const body = JSON.parse(String(init.body)) as {
          type: 'void' | 'refund';
          pin: string;
        };
        if (body.pin !== api.managerPin) {
          return respond(403, {
            error: { code: 'WRONG_PIN', message: 'Wrong PIN.', details: { attemptsLeft: 4 } },
          });
        }
        api.reversals.set(reversal[1]!, body);
        return respond(200, {
          order: {
            status: body.type === 'void' ? 'voided' : 'refunded',
            reversal: { type: body.type, status: 'approved', reason: 'x' },
          },
        });
      }
      if (path === `${base}/orders`) {
        return respond(200, {
          orders: [...api.orders.values()].map((payload) => ({
            id: `order_${payload.clientOrderId}`,
            clientOrderId: payload.clientOrderId,
            ref: payload.clientOrderId.slice(0, 8).toUpperCase(),
            eventId: 'event_1',
            gateId,
            soldBy: 'user_other',
            soldAt: payload.soldAt,
            status: 'completed',
            lines: payload.lines.map((line) => ({ ...line, name: 'General' })),
            subtotalMinor: payload.totalMinor,
            discount: null,
            tax: { name: 'VAT', ratePercent: 0, pricesIncludeTax: true, amountMinor: 0 },
            totalMinor: payload.totalMinor,
            currency: 'LKR',
            payment: { method: 'card', reference: null },
            reversal: null,
            customer: null,
            tickets: payload.ticketCodes.map((code) => ({ code, ticketTypeId: 'ga' })),
          })),
          people: { user_other: 'Kasun' },
        });
      }
      return respond(404, { error: { code: 'ROUTE_NOT_FOUND', message: 'Not found' } });
    }),
  );
  return api;
}

const cashSale = (quantity = 2) => ({
  lines: [{ ticketTypeId: 'ga', quantity }],
  discountId: null,
  payment: { method: 'cash' as const, tenderedMinor: 250000 * quantity } as
    { method: 'cash'; tenderedMinor: number } | { method: 'card'; reference: string },
  customer: null,
});

let gateCounter = 0;
let controller: PosController;

/** A till for a fresh gate: no pairing, just a signed-in person attached to its POS. */
async function till(openShift: Drawer | null = null) {
  const gateId = `gate_${gateCounter++}`;
  const api = fakeApi(gateId);
  api.openShift = openShift;
  controller = new PosController(gateId, API);
  controller.setTokenGetter(async () => 'clerk-token');
  controller.setCashier({ userId: 'user_cashier', name: 'Nimal' });
  await controller.start();
  return { api, gateId };
}

/** A till whose gate drawer this cashier opened. */
async function tillWithDrawer() {
  const setup = await till();
  const opened = await controller.openShift(100000);
  expect(opened).toEqual({ ok: true });
  return setup;
}

beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
  vi.stubGlobal('navigator', { onLine: true });
});

afterEach(() => {
  controller?.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('PosController', () => {
  it('loads the session with no pairing, opens the gate’s drawer and sells online', async () => {
    const { api } = await tillWithDrawer();

    const result = await controller.sell(cashSale(2));

    expect(controller.getSnapshot().phase).toBe('ready');
    expect(result).toMatchObject({ ok: true, receipt: { pendingSync: false, totalMinor: 500000 } });
    expect([...api.orders.values()][0]).toMatchObject({
      recordedOffline: false,
      shiftId: DRAWER_ID,
      ticketCodes: expect.any(Array),
    });
    expect(controller.getSnapshot().outbox).toEqual([]);
  });

  it('keeps a sale on the device when the API is unreachable, then syncs it', async () => {
    const { api } = await tillWithDrawer();
    api.reachable = false;

    const result = await controller.sell(cashSale(3));
    const offline = controller.getSnapshot();

    expect(result).toMatchObject({ ok: true, receipt: { pendingSync: true } });
    expect(offline.online).toBe(false);
    expect(offline.outbox).toHaveLength(1);
    expect(offline.pendingByType).toEqual({ ga: 3 });
    expect(controller.bandsLeft()).toBe(7);
    expect(offline.shift).toMatchObject({ cashSalesMinor: 750000, expectedBandsLeft: 7 });

    api.reachable = true;
    await controller.tick();
    const synced = controller.getSnapshot();

    expect(api.orders.size).toBe(1);
    expect([...api.orders.values()][0]!.recordedOffline).toBe(true);
    expect(synced.outbox).toEqual([]);
    expect(synced.lastSyncAt).not.toBeNull();
    expect(synced.recent[0]).toMatchObject({
      orderId: expect.any(String),
      receipt: { pendingSync: false },
    });
  });

  it('does not duplicate a sale whose response was lost', async () => {
    const { api } = await tillWithDrawer();
    api.loseNextResponse = true;

    const result = await controller.sell(cashSale(1));
    await controller.tick();

    expect(result).toMatchObject({ ok: true, receipt: { pendingSync: true } });
    expect(api.orders.size).toBe(1);
    expect(controller.getSnapshot().outbox).toEqual([]);
  });

  it('stops selling offline after the limit', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-15T10:00:00Z'));
    const { api } = await tillWithDrawer();
    api.reachable = false;

    vi.setSystemTime(new Date('2027-01-16T11:00:00Z'));
    const result = await controller.sell(cashSale(1));

    expect(result).toMatchObject({ ok: false, code: 'OFFLINE_TOO_LONG' });
    expect(controller.getSnapshot().outbox).toEqual([]);
  });

  it.each([
    ['NOT_ASSIGNED_TO_GATE', 'not_assigned'],
    ['POS_NOT_SET_UP', 'not_set_up'],
    ['TENANT_SUSPENDED', 'suspended'],
    ['TENANT_DELETED', 'deleted'],
    ['PLATFORM_STAFF_ACCOUNT', 'staff_account'],
  ])('stops the till on %s, keeping unsynced sales', async (code, phase) => {
    const { api } = await tillWithDrawer();
    api.reachable = false;
    await controller.sell(cashSale(1));

    api.reachable = true;
    api.refuseWith = code;
    await controller.tick();

    expect(controller.getSnapshot().phase).toBe(phase);
    expect(controller.getSnapshot().outbox).toHaveLength(1);
  });

  it('needs the gate’s drawer open to sell', async () => {
    await till();

    const result = await controller.sell(cashSale(1));

    expect(result).toMatchObject({ ok: false, code: 'NO_SHIFT' });
  });

  it('needs a connection to open the drawer', async () => {
    const { api } = await till();
    api.reachable = false;

    const result = await controller.openShift(100000);

    expect(result).toMatchObject({ ok: false, message: expect.stringContaining('connection') });
    expect(controller.getSnapshot().shift).toBeNull();
  });

  it('opens the drawer with the cash counted, and why it is not the float', async () => {
    const { api } = await till();

    const result = await controller.openShift(90000, 'One note missing');

    expect(result).toEqual({ ok: true });
    expect(api.openBodies).toEqual([{ countedCashMinor: 90000, note: 'One note missing' }]);
  });

  it('takes your own drawer opened on another device, and nobody else’s', async () => {
    const { api } = await till(
      drawer({ cashSalesMinor: 250000, expectedCashMinor: 350000, orderCount: 1 }),
    );
    const mine = controller.getSnapshot().shift;
    api.openShift = drawer({ openedBy: 'user_other' });
    await controller.tick();

    expect(mine).toMatchObject({
      id: DRAWER_ID,
      openedBy: 'user_cashier',
      expectedCashMinor: 350000,
    });
    expect(controller.getSnapshot().shift).toBeNull();
  });

  it('sells, ends the shift and counts the tray offline, then syncs in order', async () => {
    const { api } = await tillWithDrawer();
    api.reachable = false;

    await controller.sell(cashSale(2));
    await controller.sell({ ...cashSale(1), payment: { method: 'card', reference: '' } });
    await controller.endShift([{ ticketTypeId: 'ga', counted: 7 }]);
    const ended = controller.getSnapshot();
    const summary = await controller.countTray(590000, 'Short 10');

    expect(ended.shift).toBeNull();
    expect(ended.ended).toMatchObject({ id: DRAWER_ID, endedAt: expect.any(String) });
    expect(summary).toMatchObject({
      openingFloatMinor: 100000,
      openingCountedMinor: 100000,
      cashSalesMinor: 500000,
      cardSalesMinor: 250000,
      orderCount: 2,
      ticketCount: 3,
      expectedCashMinor: 600000,
      countedCashMinor: 590000,
      varianceMinor: -10000,
      expectedBandsLeft: 7,
      countedBandsLeft: 7,
      bandsVariance: 0,
      // One band per ticket allocated (BANDS.md): 10 General, 3 sold while offline.
      bandsByType: [{ name: 'General', expectedLeft: 7, counted: 7, variance: 0 }],
    });
    expect(controller.getSnapshot().ended).toBeNull();
    expect(controller.getSnapshot().outbox).toHaveLength(4);

    api.reachable = true;
    await controller.tick();

    expect(api.calls).toEqual([
      'open',
      `order ${DRAWER_ID}`,
      `order ${DRAWER_ID}`,
      `end ${DRAWER_ID}`,
      `close ${DRAWER_ID}`,
    ]);
    expect(api.endBodies).toEqual([
      {
        endedAt: expect.any(String),
        endedBy: 'user_cashier',
        countedBands: [{ ticketTypeId: 'ga', counted: 7 }],
        countedBandsLeft: 7,
      },
    ]);
    expect(api.closeBodies).toEqual([
      {
        closedAt: expect.any(String),
        countedCashMinor: 590000,
        countedBy: 'user_cashier',
        note: 'Short 10',
      },
    ]);
    expect(controller.getSnapshot().outbox).toEqual([]);
    expect(controller.getSnapshot().shift).toBeNull();
    expect(controller.getSnapshot().ended).toBeNull();
  });

  it('keeps an ended drawer to count, and opens no other until it is counted', async () => {
    await tillWithDrawer();

    await controller.endShift([{ ticketTypeId: 'ga', counted: 10 }]);
    await controller.tick();
    const waiting = controller.getSnapshot().ended;
    const early = await controller.openShift(100000);
    await controller.countTray(100000, '');
    await controller.tick();
    const next = await controller.openShift(100000);

    expect(waiting).toMatchObject({ id: DRAWER_ID, endedAt: expect.any(String) });
    expect(early).toEqual({ ok: false, message: 'Count your last drawer first.' });
    expect(next).toEqual({ ok: true });
  });

  it('shows only the next cashier’s drawer once they sign in on this browser', async () => {
    const { api } = await tillWithDrawer();
    api.reachable = false;
    await controller.sell(cashSale(1));
    await controller.endShift([{ ticketTypeId: 'ga', counted: 9 }]);

    // The first cashier signs out; the next one signs in on the same browser.
    api.reachable = true;
    api.signedIn = 'user_next';
    controller.setCashier({ userId: 'user_next', name: 'Kasun' });
    const switched = controller.getSnapshot();
    await controller.tick();

    expect(switched.ended).toBeNull();
    expect(switched.session?.user).toEqual({
      userId: 'user_next',
      role: 'cashier',
      canApprove: false,
    });
    // What the first cashier did on this till syncs in their name.
    expect(api.calls).toEqual(['open', `order ${DRAWER_ID}`, `end ${DRAWER_ID}`]);
    expect(api.endBodies).toEqual([
      {
        endedAt: expect.any(String),
        endedBy: 'user_cashier',
        countedBands: [{ ticketTypeId: 'ga', counted: 9 }],
        countedBandsLeft: 9,
      },
    ]);
    expect([...api.orders.values()][0]).toMatchObject({ soldBy: 'user_cashier' });
    expect(controller.getSnapshot()).toMatchObject({ shift: null, ended: null, outbox: [] });
  });

  it('lets go of the drawer when a manager counted it', async () => {
    const { api } = await tillWithDrawer();

    api.openShift = null;
    await controller.tick();

    expect(controller.getSnapshot().shift).toBeNull();
    expect(controller.getSnapshot().ended).toBeNull();
  });

  it('lists every cashier’s sales at the POS, with names', async () => {
    await tillWithDrawer();
    await controller.sell(cashSale(1));

    const result = await controller.fetchSales('drawer');

    expect(result).toMatchObject({ ok: true, people: { user_other: 'Kasun' } });
    expect(result.ok && result.sales[0]).toMatchObject({
      soldBy: 'user_other',
      orderId: expect.any(String),
      receipt: { tickets: [{ name: 'General' }], pendingSync: false },
    });
    expect(controller.getSnapshot().people).toEqual({ user_other: 'Kasun' });
  });

  it('refuses cash that does not cover the total', async () => {
    await tillWithDrawer();

    const result = await controller.sell({
      ...cashSale(2),
      payment: { method: 'cash', tenderedMinor: 1 },
    });

    expect(result).toMatchObject({ ok: false, code: 'CASH_SHORT' });
  });
});

describe('customers and voids at the till', () => {
  it('finds a returning customer by number, and says when the lookup needs a connection', async () => {
    const { api } = await tillWithDrawer();
    api.customers.set('+94771234567', { id: 'cust_1', name: 'Nimal Perera' });

    const found = await controller.lookupCustomer('+94771234567');
    const fresh = await controller.lookupCustomer('+447700900123');
    api.reachable = false;
    const offline = await controller.lookupCustomer('+94771234567');

    expect(found).toMatchObject({ ok: true, customer: { id: 'cust_1', name: 'Nimal Perera' } });
    expect(fresh).toEqual({ ok: true, phone: '+447700900123', customer: null });
    expect(offline).toMatchObject({ ok: false, offline: true });
  });

  it('voids with a manager’s PIN, and says when the PIN is wrong', async () => {
    const { api } = await tillWithDrawer();
    await controller.sell(cashSale(1));
    await controller.sell(cashSale(1));
    const listed = await controller.fetchSales('drawer');
    if (!listed.ok) throw new Error(listed.message);
    const [first, second] = listed.sales;

    const wrong = await controller.reverse(first!, {
      type: 'void',
      reason: 'Mistake',
      pin: '1111',
    });
    const approved = await controller.reverse(first!, {
      type: 'void',
      reason: 'Mistake',
      pin: '2580',
    });
    const refunded = await controller.reverse(second!, {
      type: 'refund',
      reason: 'Changed mind',
      pin: '2580',
    });

    expect(wrong).toEqual({ ok: false, code: 'WRONG_PIN', message: 'Wrong PIN.', attemptsLeft: 4 });
    expect(approved).toEqual({ ok: true, approved: true });
    expect(refunded).toEqual({ ok: true, approved: true });
    expect(api.reversals.get(first!.orderId!)).toMatchObject({ pin: '2580' });
  });

  it('cannot void a sale that has not synced', async () => {
    const { api } = await tillWithDrawer();
    api.reachable = false;
    const sale = await controller.sell(cashSale(1));
    if (!sale.ok) throw new Error(sale.message);
    const [local] = controller.getSnapshot().recent;

    const result = await controller.reverse(local!, {
      type: 'void',
      reason: 'Mistake',
      pin: '2580',
    });

    expect(result).toMatchObject({ ok: false, code: 'NOT_SYNCED' });
  });
});

describe('withPending', () => {
  it('adds the device’s unsynced sales in this drawer, and only those', () => {
    const entry = (
      shiftId: string,
      method: 'cash' | 'card' | 'bank_transfer',
      totalMinor: number,
    ) => ({
      clientOrderId: crypto.randomUUID(),
      gateId: 'g',
      eventId: 'e',
      createdAt: new Date().toISOString(),
      error: null,
      payload: {
        clientOrderId: 'x',
        soldAt: '',
        recordedOffline: true,
        lines: [{ ticketTypeId: 'ga', quantity: 2, unitPriceMinor: totalMinor / 2 }],
        discount: null,
        tax: { name: 'VAT', ratePercent: 0, pricesIncludeTax: true },
        totalMinor,
        payment:
          method === 'cash'
            ? { method: 'cash' as const, tenderedMinor: totalMinor }
            : { method, reference: '' },
        customer: null,
        ticketCodes: [],
        shiftId,
      },
    });

    const result = withPending(drawer(), [
      entry(DRAWER_ID, 'cash', 1000),
      entry(DRAWER_ID, 'card', 500),
      entry(DRAWER_ID, 'bank_transfer', 300),
      entry('another-drawer', 'cash', 9999),
    ]);

    expect(result).toMatchObject({
      orderCount: 3,
      ticketCount: 6,
      cashSalesMinor: 1000,
      cardSalesMinor: 500,
      transferSalesMinor: 300,
      expectedCashMinor: 101000,
      bandsUsed: 6,
      expectedBandsLeft: 4,
    });
  });
});
