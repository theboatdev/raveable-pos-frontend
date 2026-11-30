import { generateTicketCodes, orderRef } from './codes';
import { idb } from './idb';
import { computeTotals } from './pricing';
import type {
  CashUpSummary,
  DrawerShift,
  MyPos,
  OrderPayload,
  OutboxEntry,
  PosApiOrder,
  BandCount,
  PosCustomer,
  PosExpenses,
  PosSale,
  PosSession,
  Receipt,
  RecentSale,
} from './types';
import { isSale } from './types';
import type { Expense, ExpenseCategory } from '@/lib/api/types';

export type ExpenseResult =
  | { ok: true; expense: Expense }
  | { ok: false; code: string; message: string; attemptsLeft?: number };

/**
 * The gate POS engine: the cached session, the gate's cash drawer, selling online or
 * into the outbox, and syncing. React reads it through useSyncExternalStore
 * (components/pos/pos-provider).
 *
 * The POS belongs to the gate (backend ADR-0012): an Owner sets it up and attaches the
 * people who sell there. There is no device pairing; any browser an attached person
 * signs in to runs it.
 *
 * Offline rules (backend ADR-0006):
 * - A sale is sent at once when the API is reachable. If it cannot be reached, the sale
 *   is kept in the outbox, marked `recordedOffline`, and the API accepts it later even
 *   past an allocation, a quota or the bands (flagged as oversold).
 * - Every sale has an id made here (`clientOrderId`); the API saves it once however
 *   often the outbox sends it.
 * - A till that has not reached the API for `offlineLimitHours` stops selling.
 * - Selling needs the gate's drawer open. Opening it needs a connection (it is shared
 *   by the gate's cashiers); closing it goes through the outbox, so it works offline.
 */

export type PosPhase =
  | 'starting'
  | 'ready'
  | 'not_assigned'
  | 'not_set_up'
  | 'needs_network'
  | 'suspended'
  | 'deleted'
  | 'staff_account';

export interface PosState {
  phase: PosPhase;
  session: PosSession | null;
  /** Whether the last call to the API got through. */
  online: boolean;
  lastContactAt: string | null;
  lastSyncAt: string | null;
  outbox: OutboxEntry[];
  /** Tickets per ticket type waiting in the outbox; not yet in the API's counts. */
  pendingByType: Record<string, number>;
  /** Tickets waiting in the outbox: bands handed out the API has not counted yet. */
  pendingTickets: number;
  recent: RecentSale[];
  /** The last problem worth showing, for example a refused sync. */
  notice: string | null;
  /**
   * The signed-in person's own open drawer at the gate (one tray per cashier, backend
   * ADR-0014), with this device's unsynced sales added.
   */
  shift: DrawerShift | null;
  /** Their drawer after End shift, waiting for its tray to be counted. */
  ended: DrawerShift | null;
  /** Names of the organisation's people, by user id, from the last sales list. */
  people: Record<string, string>;
}

export interface CartLine {
  ticketTypeId: string;
  quantity: number;
}

export interface SaleDraft {
  lines: CartLine[];
  discountId: string | null;
  payment:
    | { method: 'cash'; tenderedMinor: number }
    | { method: 'card' | 'bank_transfer'; reference: string };
  customer: { phone: string; name: string; email: string; marketingConsent: boolean } | null;
}

export type SaleResult =
  { ok: true; receipt: Receipt } | { ok: false; code: string; message: string };

export class PosApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Wrong manager PINs left before it locks (WRONG_PIN). */
    readonly attemptsLeft?: number,
  ) {
    super(message);
  }
  /** Worth retrying later: no network, timeouts, server errors, no Clerk session yet. */
  get transient() {
    return this.status === 0 || this.status >= 500 || this.code === 'NO_SESSION';
  }
}

/** Within the same millisecond: sales, then a drawer's end, then its count. */
const QUEUE_RANK = { order: 0, 'shift.end': 1, 'shift.close': 2 } as const;

/** Outbox order: oldest first, then sales before a drawer's end before its count. */
const byQueueOrder = (a: OutboxEntry, b: OutboxEntry) =>
  a.createdAt.localeCompare(b.createdAt) ||
  QUEUE_RANK[a.kind ?? 'order'] - QUEUE_RANK[b.kind ?? 'order'];

const RECENT_LIMIT = 30;
const REFRESH_MS = 30_000;
const TOKEN_TIMEOUT_MS = 5_000;

const CASHIER_KEY = 'raveable.pos.cashier';

/** Answers that change what the till can do at all, and the phase each leads to. */
const BLOCKING: Record<string, PosPhase> = {
  NOT_ASSIGNED_TO_GATE: 'not_assigned',
  POS_NOT_SET_UP: 'not_set_up',
  TENANT_SUSPENDED: 'suspended',
  TENANT_DELETED: 'deleted',
  PLATFORM_STAFF_ACCOUNT: 'staff_account',
};

/** Refusals that mean the till's figures are stale: refresh them. */
const STALE = new Set([
  'SALE_OUT_OF_DATE',
  'SOLD_OUT',
  'GATE_ALLOCATION_USED',
  'OUT_OF_BANDS',
  'DRAWER_NOT_OPEN',
  'NOT_SELLABLE',
]);

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private mode: offline sales just do not say who made them.
  }
}

const withTimeout = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);

/** This device's unsynced sales in a drawer, added to the API's figures for it. */
export function withPending(shift: DrawerShift, outbox: OutboxEntry[]): DrawerShift {
  let cash = 0;
  let card = 0;
  let transfer = 0;
  let orders = 0;
  let tickets = 0;
  for (const entry of outbox) {
    if (!isSale(entry) || entry.error) continue;
    if (entry.payload.shiftId !== shift.id) continue;
    orders += 1;
    tickets += entry.payload.lines.reduce((sum, line) => sum + line.quantity, 0);
    const { method } = entry.payload.payment;
    if (method === 'cash') cash += entry.payload.totalMinor;
    else if (method === 'card') card += entry.payload.totalMinor;
    else transfer += entry.payload.totalMinor;
  }
  return {
    ...shift,
    orderCount: shift.orderCount + orders,
    ticketCount: shift.ticketCount + tickets,
    cashSalesMinor: shift.cashSalesMinor + cash,
    cardSalesMinor: shift.cardSalesMinor + card,
    transferSalesMinor: (shift.transferSalesMinor ?? 0) + transfer,
    expectedCashMinor: shift.expectedCashMinor + cash,
    bandsUsed: shift.bandsUsed + tickets,
    expectedBandsLeft: shift.expectedBandsLeft - tickets,
  };
}

/** An order from the API as the till shows it: a receipt that can be printed again. */
export function saleFromOrder(order: PosApiOrder): PosSale {
  const names = new Map(order.lines.map((line) => [line.ticketTypeId, line.name]));
  return {
    clientOrderId: order.clientOrderId,
    gateId: order.gateId,
    eventId: order.eventId,
    orderId: order.id,
    soldBy: order.soldBy,
    status: order.status,
    reversal: order.reversal?.status ?? null,
    reversalType: order.reversal?.type,
    customer: order.customer,
    receipt: {
      clientOrderId: order.clientOrderId,
      ref: order.ref,
      soldAt: order.soldAt,
      currency: order.currency,
      lines: order.lines.map(({ name, quantity, unitPriceMinor, ticketTypeId }) => ({
        name,
        quantity,
        unitPriceMinor,
        ticketTypeId,
      })),
      subtotalMinor: order.subtotalMinor,
      discount: order.discount
        ? { name: order.discount.name, amountMinor: order.discount.amountMinor }
        : null,
      tax: {
        name: order.tax.name,
        ratePercent: order.tax.ratePercent,
        inclusive: order.tax.pricesIncludeTax,
        amountMinor: order.tax.amountMinor,
      },
      totalMinor: order.totalMinor,
      payment:
        order.payment.method === 'cash'
          ? order.payment
          : { method: order.payment.method, reference: order.payment.reference ?? '' },
      tickets: order.tickets.map((ticket) => ({
        code: ticket.code,
        name: names.get(ticket.ticketTypeId) ?? 'Ticket',
        ticketTypeId: ticket.ticketTypeId,
        status: ticket.status,
      })),
      refundedMinor: order.refundedMinor ?? 0,
      pendingSync: false,
    },
  };
}

export class PosController {
  private state: PosState;
  private readonly initial: PosState;
  private listeners = new Set<() => void>();
  private getToken: () => Promise<string | null> = async () => null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private syncing: Promise<void> | null = null;
  private stopped = false;

  constructor(
    readonly gateId: string,
    private readonly apiUrl: string,
  ) {
    this.state = {
      phase: 'starting',
      session: null,
      online: true,
      lastContactAt: null,
      lastSyncAt: null,
      outbox: [],
      pendingByType: {},
      pendingTickets: 0,
      recent: [],
      notice: null,
      shift: null,
      ended: null,
      people: {},
    };
    this.initial = this.state;
  }

  private get base() {
    return `/v1/pos/gates/${encodeURIComponent(this.gateId)}`;
  }

  // ── React glue ────────────────────────────────────────────────────────────

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.state;

  getServerSnapshot = () => this.initial;

  private set(patch: Partial<PosState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  setTokenGetter(getToken: () => Promise<string | null>) {
    this.getToken = getToken;
  }

  /**
   * Who is signed in, remembered so offline sales, ends and counts can say who made them.
   * When someone else signs in on this browser (the next cashier), the last person's
   * drawer leaves the screen at once and the till asks the API for theirs.
   */
  setCashier(cashier: { userId: string; name: string | null }) {
    const before = this.cashier()?.userId;
    writeStorage(CASHIER_KEY, JSON.stringify(cashier));
    if (before === undefined || before === cashier.userId) return;
    const { shift, ended, session } = this.state;
    this.set({
      shift: shift?.openedBy === cashier.userId ? shift : null,
      ended: ended?.openedBy === cashier.userId ? ended : null,
      // Until the API answers for them: no void or refund, no other person's drawer.
      session: session && {
        ...session,
        user: { userId: cashier.userId, role: 'cashier', canApprove: false },
        openShift: null,
        endedShift: null,
      },
    });
    void this.refresh();
  }

  cashier(): { userId: string; name: string | null } | null {
    const raw = readStorage(CASHIER_KEY);
    return raw ? (JSON.parse(raw) as { userId: string; name: string | null }) : null;
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  async start() {
    this.stopped = false;
    window.addEventListener('online', this.onOnline);
    this.timer = setInterval(() => void this.tick(), REFRESH_MS);

    const [session, meta, shift, ended] = await Promise.all([
      idb.get<PosSession>('kv', `session:${this.gateId}`),
      idb.get<{ lastContactAt: string | null; lastSyncAt: string | null }>(
        'kv',
        `meta:${this.gateId}`,
      ),
      idb.get<DrawerShift>('kv', `shift:${this.gateId}`),
      idb.get<DrawerShift>('kv', `ended:${this.gateId}`),
    ]);
    await this.reloadLocal();
    // Only the signed-in person's drawer: the browser may be shared at the gate.
    const me = this.cashier()?.userId;
    this.set({
      session: session ?? null,
      shift: shift && shift.openedBy === me ? shift : null,
      ended: ended && ended.openedBy === me ? ended : null,
      lastContactAt: meta?.lastContactAt ?? null,
      lastSyncAt: meta?.lastSyncAt ?? null,
      online: navigator.onLine,
      phase: session ? 'ready' : 'starting',
    });
    await this.tick();
  }

  stop() {
    this.stopped = true;
    window.removeEventListener('online', this.onOnline);
    if (this.timer) clearInterval(this.timer);
  }

  private onOnline = () => void this.tick();

  /** Refresh the session, then push the outbox. Runs every 30 s and when back online. */
  async tick() {
    if (this.stopped) return;
    await this.refresh();
    await this.sync();
  }

  // ── API ───────────────────────────────────────────────────────────────────

  private async call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    let token: string | null = null;
    try {
      token = await withTimeout(this.getToken(), TOKEN_TIMEOUT_MS);
    } catch {
      token = null;
    }
    if (!token) throw new PosApiError(0, 'NO_SESSION', 'Waiting for your sign-in to load.');

    let response: Response;
    try {
      response = await fetch(`${this.apiUrl}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${token}`,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store',
      });
    } catch {
      this.markContact(false);
      throw new PosApiError(0, 'NETWORK', 'No connection to Raveable.');
    }
    const json = (await response.json().catch(() => null)) as
      | (T & { error?: { code: string; message: string; details?: { attemptsLeft?: number } } })
      | null;
    if (response.status >= 500) this.markContact(false);
    else this.markContact(true);
    if (!response.ok) {
      throw new PosApiError(
        response.status,
        json?.error?.code ?? 'UNKNOWN',
        json?.error?.message ?? `Request failed (${response.status}).`,
        json?.error?.details?.attemptsLeft,
      );
    }
    return json as T;
  }

  private markContact(ok: boolean) {
    if (!ok) {
      if (this.state.online) this.set({ online: false });
      return;
    }
    const lastContactAt = new Date().toISOString();
    this.set({ online: true, lastContactAt });
    void this.saveMeta();
  }

  private saveMeta() {
    return idb.put(
      'kv',
      { lastContactAt: this.state.lastContactAt, lastSyncAt: this.state.lastSyncAt },
      `meta:${this.gateId}`,
    );
  }

  /** Answers that stop the till as a whole (not attached, not set up, tenant gone). */
  private handleBlocking(error: PosApiError): boolean {
    const phase = BLOCKING[error.code];
    if (!phase) return false;
    this.set({ phase });
    return true;
  }

  async refresh() {
    try {
      const session = await this.call<PosSession>('GET', `${this.base}/session`);
      await idb.put('kv', session, `session:${this.gateId}`);
      this.set({ session, phase: 'ready' });
      await this.takeServerShift(session);
    } catch (error) {
      if (!(error instanceof PosApiError)) throw error;
      if (this.handleBlocking(error)) return;
      // Offline with nothing cached: the till cannot start until it reaches the API once.
      if (!this.state.session)
        this.set({ phase: error.transient ? 'needs_network' : 'starting', notice: error.message });
    }
  }

  /** The POS terminals the signed-in person is attached to, for switching between them. */
  async myPos(): Promise<MyPos[]> {
    try {
      const { gates } = await this.call<{ gates: MyPos[] }>('GET', '/v1/pos/gates');
      return gates.filter((gate) => gate.eventStatus !== 'closed');
    } catch (error) {
      if (!(error instanceof PosApiError)) throw error;
      return [];
    }
  }

  // ── Selling ───────────────────────────────────────────────────────────────

  /** Whether the till may still sell offline: it reached the API recently enough. */
  canSellOffline(now = Date.now()) {
    const { lastContactAt, session } = this.state;
    if (!lastContactAt || !session) return false;
    return now - new Date(lastContactAt).getTime() < session.offlineLimitHours * 3_600_000;
  }

  /** Bands the gate has left, as far as this till knows: one goes with each ticket. */
  bandsLeft() {
    const session = this.state.session;
    return session ? Math.max(0, session.pos.bandsLeft - this.state.pendingTickets) : 0;
  }

  async sell(draft: SaleDraft): Promise<SaleResult> {
    const session = this.state.session;
    if (!session) return { ok: false, code: 'NOT_READY', message: 'The till has not loaded yet.' };
    const shift = this.state.shift;
    if (!shift) {
      return {
        ok: false,
        code: 'NO_SHIFT',
        message: 'Open your cash drawer before selling.',
      };
    }

    const types = new Map(session.ticketTypes.map((type) => [type.id, type]));
    const lines = draft.lines
      .filter((line) => line.quantity > 0)
      .map((line) => {
        const type = types.get(line.ticketTypeId)!;
        return {
          ticketTypeId: type.id,
          name: type.name,
          quantity: line.quantity,
          unitPriceMinor: type.priceMinor,
        };
      });
    const preset = session.discountPresets.find((p) => p.id === draft.discountId) ?? null;
    const tax = session.organisation.tax;
    const totals = computeTotals({ lines, discount: preset, tax });
    const clientOrderId = crypto.randomUUID();
    const ticketCount = lines.reduce((sum, line) => sum + line.quantity, 0);

    const payload: OrderPayload = {
      clientOrderId,
      soldAt: new Date().toISOString(),
      recordedOffline: false,
      soldBy: this.cashier()?.userId,
      lines: lines.map(({ ticketTypeId, quantity, unitPriceMinor }) => ({
        ticketTypeId,
        quantity,
        unitPriceMinor,
      })),
      discount: preset
        ? { presetId: preset.id, name: preset.name, type: preset.type, value: preset.value }
        : null,
      tax: { name: tax.name, ratePercent: tax.ratePercent, pricesIncludeTax: tax.pricesIncludeTax },
      totalMinor: totals.totalMinor,
      payment: draft.payment,
      customer: draft.customer,
      ticketCodes: generateTicketCodes(ticketCount),
      shiftId: shift.id,
    };
    if (draft.payment.method === 'cash' && draft.payment.tenderedMinor < totals.totalMinor) {
      return { ok: false, code: 'CASH_SHORT', message: 'Cash received is less than the total.' };
    }

    const receipt: Receipt = {
      clientOrderId,
      ref: orderRef(clientOrderId),
      soldAt: payload.soldAt,
      currency: session.organisation.currency,
      lines: lines.map(({ name, quantity, unitPriceMinor }) => ({
        name,
        quantity,
        unitPriceMinor,
      })),
      subtotalMinor: totals.subtotalMinor,
      discount: preset ? { name: preset.name, amountMinor: totals.discountMinor } : null,
      tax: {
        name: tax.name,
        ratePercent: tax.ratePercent,
        inclusive: tax.pricesIncludeTax,
        amountMinor: totals.taxMinor,
      },
      totalMinor: totals.totalMinor,
      payment:
        draft.payment.method === 'cash'
          ? { ...draft.payment, changeMinor: draft.payment.tenderedMinor - totals.totalMinor }
          : draft.payment,
      tickets: lines
        .flatMap((line) => Array.from({ length: line.quantity }, () => line.name))
        .map((name, index) => ({ name, code: payload.ticketCodes[index]! })),
      pendingSync: false,
    };

    if (this.state.online) {
      try {
        const { order } = await this.call<{ order: { id: string } }>(
          'POST',
          `${this.base}/orders`,
          payload,
        );
        this.takeFromSession(lines, draft.payment.method, totals.totalMinor);
        await this.remember({ receipt, orderId: order.id });
        void this.refresh();
        return { ok: true, receipt };
      } catch (error) {
        if (!(error instanceof PosApiError)) throw error;
        if (this.handleBlocking(error))
          return { ok: false, code: error.code, message: error.message };
        if (!error.transient) {
          if (STALE.has(error.code)) void this.refresh();
          return { ok: false, code: error.code, message: error.message };
        }
        // The API could not be reached: fall through and keep the sale on the device.
      }
    }

    if (!this.canSellOffline()) {
      return {
        ok: false,
        code: 'OFFLINE_TOO_LONG',
        message: `This till has not reached Raveable for over ${session.offlineLimitHours} hours. Connect to the internet to keep selling.`,
      };
    }
    const entry: OutboxEntry = {
      clientOrderId,
      gateId: this.gateId,
      eventId: session.event.id,
      createdAt: payload.soldAt,
      payload: { ...payload, recordedOffline: true },
      error: null,
    };
    await idb.put('outbox', entry);
    const offlineReceipt = { ...receipt, pendingSync: true };
    await this.remember({ receipt: offlineReceipt, orderId: null });
    await this.reloadLocal();
    // The drawer's figures include this sale until the API counts it.
    await this.saveShift(withPending(shift, [entry]));
    return { ok: true, receipt: offlineReceipt };
  }

  /**
   * An accepted online sale comes off the cached availability, bands and drawer figures
   * until the next refresh.
   */
  private takeFromSession(
    lines: CartLine[],
    method: SaleDraft['payment']['method'],
    totalMinor: number,
  ) {
    const session = this.state.session;
    const shift = this.state.shift;
    if (!session) return;
    const sold = new Map(lines.map((line) => [line.ticketTypeId, line.quantity]));
    const tickets = lines.reduce((sum, line) => sum + line.quantity, 0);
    this.set({
      session: {
        ...session,
        pos: {
          ...session.pos,
          bandsUsed: session.pos.bandsUsed + tickets,
          bandsLeft: Math.max(0, session.pos.bandsLeft - tickets),
        },
        ticketTypes: session.ticketTypes.map((type) => {
          const quantity = sold.get(type.id) ?? 0;
          return {
            ...type,
            sold: type.sold + quantity,
            remaining: Math.max(0, type.remaining - quantity),
          };
        }),
      },
      shift: shift && {
        ...shift,
        orderCount: shift.orderCount + 1,
        ticketCount: shift.ticketCount + tickets,
        cashSalesMinor: shift.cashSalesMinor + (method === 'cash' ? totalMinor : 0),
        cardSalesMinor: shift.cardSalesMinor + (method === 'card' ? totalMinor : 0),
        transferSalesMinor:
          (shift.transferSalesMinor ?? 0) + (method === 'bank_transfer' ? totalMinor : 0),
        expectedCashMinor: shift.expectedCashMinor + (method === 'cash' ? totalMinor : 0),
        bandsUsed: shift.bandsUsed + tickets,
        expectedBandsLeft: shift.expectedBandsLeft - tickets,
      },
    });
  }

  private async remember({ receipt, orderId }: { receipt: Receipt; orderId: string | null }) {
    const sale: RecentSale = {
      clientOrderId: receipt.clientOrderId,
      gateId: this.gateId,
      eventId: this.state.session?.event.id ?? '',
      receipt,
      orderId,
      reversal: null,
      soldBy: this.cashier()?.userId,
    };
    await idb.put('recent', sale);
    await this.reloadLocal();
  }

  private async reloadLocal() {
    const [outbox, recent] = await Promise.all([
      idb.byGate<OutboxEntry>('outbox', this.gateId),
      idb.byGate<RecentSale>('recent', this.gateId),
    ]);
    outbox.sort(byQueueOrder);
    recent.sort((a, b) => b.receipt.soldAt.localeCompare(a.receipt.soldAt));
    for (const old of recent.slice(RECENT_LIMIT)) await idb.delete('recent', old.clientOrderId);

    const pendingByType: Record<string, number> = {};
    let pendingTickets = 0;
    for (const entry of outbox) {
      if (!isSale(entry)) continue;
      for (const line of entry.payload.lines) {
        pendingByType[line.ticketTypeId] = (pendingByType[line.ticketTypeId] ?? 0) + line.quantity;
        pendingTickets += line.quantity;
      }
    }
    this.set({ outbox, pendingByType, pendingTickets, recent: recent.slice(0, RECENT_LIMIT) });
  }

  // ── The gate's cash drawer ────────────────────────────────────────────────

  private async saveShift(shift: DrawerShift | null) {
    if (shift) await idb.put('kv', shift, `shift:${this.gateId}`);
    else await idb.delete('kv', `shift:${this.gateId}`);
    this.set({ shift });
  }

  private async saveEnded(ended: DrawerShift | null) {
    if (ended) await idb.put('kv', ended, `ended:${this.gateId}`);
    else await idb.delete('kv', `ended:${this.gateId}`);
    this.set({ ended });
  }

  /**
   * Opens the signed-in person's own drawer with the cash counted in their tray, and a
   * note if that is not the float the Owner set (backend ADR-0014). Needs a connection.
   * If it is already open on another device, this till takes it. Refused while their last
   * drawer at the gate waits to be counted.
   */
  async openShift(
    countedCashMinor: number,
    note = '',
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    try {
      const { shift } = await this.call<{ shift: DrawerShift }>('POST', `${this.base}/shifts`, {
        countedCashMinor,
        note,
      });
      await this.saveShift(withPending(shift, this.state.outbox));
      // Fresh availability and drawer figures before the first sale.
      await this.refresh();
      return { ok: true };
    } catch (error) {
      if (!(error instanceof PosApiError)) throw error;
      if (this.handleBlocking(error)) return { ok: false, message: error.message };
      // Their last drawer is still to count: the session brings it, to count here.
      if (error.code === 'DRAWER_NOT_COUNTED') await this.refresh();
      return {
        ok: false,
        message: error.transient
          ? 'Opening the drawer needs a connection. Try again when the till is online.'
          : error.message,
      };
    }
  }

  /**
   * End shift: the drawer takes no more sales, at once and offline too (through the
   * outbox), so the next cashier can put their tray in. With the gate's bands left when
   * no one else has a drawer open at the gate. The tray is counted next, here or by a
   * manager on Shifts & cash-up.
   */
  async endShift(countedBands: BandCount[]) {
    const shift = this.state.shift;
    if (!shift) return;
    // Bands left per ticket type (BANDS.md); the total goes along for older APIs.
    const countedBandsLeft = countedBands.reduce((sum, row) => sum + row.counted, 0);
    const endedAt = new Date().toISOString();
    await idb.put('outbox', {
      clientOrderId: `shift-end:${shift.id}`,
      kind: 'shift.end',
      shiftId: shift.id,
      gateId: this.gateId,
      eventId: this.state.session?.event.id ?? '',
      createdAt: endedAt,
      payload: { endedAt, endedBy: this.cashier()?.userId, countedBands, countedBandsLeft },
      error: null,
    } satisfies OutboxEntry);
    await this.saveShift(null);
    await this.saveEnded({ ...shift, endedAt, countedBandsLeft, bandCounts: countedBands });
    await this.reloadLocal();
    void this.sync();
  }

  /**
   * Counts the ended drawer's tray at the till, blind. Works offline (through the
   * outbox). Only now does the till show what was expected and the differences; they
   * are the till's figures, and the API works out the official ones.
   */
  async countTray(countedCashMinor: number, note: string): Promise<CashUpSummary | null> {
    const shift = this.state.ended;
    if (!shift) return null;
    const closedAt = new Date().toISOString();
    await idb.put('outbox', {
      clientOrderId: `shift-close:${shift.id}`,
      kind: 'shift.close',
      shiftId: shift.id,
      gateId: this.gateId,
      eventId: this.state.session?.event.id ?? '',
      createdAt: closedAt,
      payload: { closedAt, countedCashMinor, countedBy: this.cashier()?.userId, note },
      error: null,
    } satisfies OutboxEntry);
    await this.saveEnded(null);
    await this.reloadLocal();
    void this.sync();
    const bands = shift.countedBandsLeft ?? null;
    return {
      openedAt: shift.openedAt,
      openingFloatMinor: shift.openingFloatMinor,
      openingCountedMinor: shift.openingCountedMinor,
      cashSalesMinor: shift.cashSalesMinor,
      cardSalesMinor: shift.cardSalesMinor,
      transferSalesMinor: shift.transferSalesMinor ?? 0,
      cashExpensesMinor: shift.cashExpensesMinor ?? 0,
      expenseCount: shift.expenseCount ?? 0,
      orderCount: shift.orderCount,
      ticketCount: shift.ticketCount,
      summary: shift.summary,
      expectedCashMinor: shift.expectedCashMinor,
      countedCashMinor,
      varianceMinor: countedCashMinor - shift.expectedCashMinor,
      expectedBandsLeft: shift.expectedBandsLeft,
      countedBandsLeft: bands,
      bandsVariance: bands === null ? null : bands - shift.expectedBandsLeft,
      bandsByType: this.bandsByType(shift.bandCounts ?? []),
    };
  }

  /**
   * Each ticket type's band count against what the gate should have left of it: one band
   * per ticket allocated, less those sold (BANDS.md). The till's figures, from its cached
   * session; the API works out the official ones.
   */
  private bandsByType(counts: BandCount[]) {
    const types = new Map((this.state.session?.ticketTypes ?? []).map((t) => [t.id, t]));
    // Sales still waiting in the outbox are not in the cached sold counts yet.
    const waiting = new Map<string, number>();
    for (const entry of this.state.outbox) {
      if (!isSale(entry) || entry.error) continue;
      for (const line of entry.payload.lines) {
        waiting.set(line.ticketTypeId, (waiting.get(line.ticketTypeId) ?? 0) + line.quantity);
      }
    }
    return counts.flatMap((row) => {
      const type = types.get(row.ticketTypeId);
      if (!type) return [];
      const expectedLeft = type.allocated - type.sold - (waiting.get(type.id) ?? 0);
      return [
        {
          name: type.name,
          expectedLeft,
          counted: row.counted,
          variance: row.counted - expectedLeft,
        },
      ];
    });
  }

  /**
   * The signed-in person's drawers as the API reports them, with this device's unsynced
   * sales added. An end or count still waiting in this device's outbox wins: the API does
   * not know about it yet.
   */
  private async takeServerShift(session: PosSession) {
    const pending = (kind: 'shift.end' | 'shift.close', id: string) =>
      this.state.outbox.some((e) => e.kind === kind && e.shiftId === id && !e.error);
    const outbox = this.state.outbox;
    let open = session.openShift ?? null;
    let ended = session.endedShift ? withPending(session.endedShift, outbox) : null;
    if (open && pending('shift.end', open.id)) {
      // Ended here; the API still has it open. Keep this till's ended copy.
      ended = this.state.ended?.id === open.id ? this.state.ended : withPending(open, outbox);
      open = null;
    }
    if (ended && pending('shift.close', ended.id)) ended = null;
    await this.saveShift(open ? withPending(open, outbox) : null);
    await this.saveEnded(ended);
  }

  // ── Sync ──────────────────────────────────────────────────────────────────

  /** Sends the outbox oldest first. Stops at the first sign the API is unreachable. */
  sync(): Promise<void> {
    this.syncing ??= this.runSync().finally(() => {
      this.syncing = null;
    });
    return this.syncing;
  }

  private async runSync() {
    const entries = (await idb.byGate<OutboxEntry>('outbox', this.gateId)).sort(byQueueOrder);
    let reachedEnd = true;
    for (const entry of entries) {
      if (entry.error) continue;
      try {
        if (entry.kind === 'shift.end' || entry.kind === 'shift.close') {
          const action = entry.kind === 'shift.end' ? 'end' : 'close';
          await this.call('POST', `${this.base}/shifts/${entry.shiftId}/${action}`, entry.payload);
          await idb.delete('outbox', entry.clientOrderId);
          continue;
        }
        if (entry.kind !== undefined && entry.kind !== 'order') {
          // Left by an older version of the till (device shifts): nothing to send now.
          await idb.delete('outbox', entry.clientOrderId);
          continue;
        }
        const { order } = await this.call<{ order: { id: string } }>(
          'POST',
          `${this.base}/orders`,
          entry.payload,
        );
        await idb.delete('outbox', entry.clientOrderId);
        const recent = await idb.get<RecentSale>('recent', entry.clientOrderId);
        if (recent) {
          await idb.put('recent', {
            ...recent,
            orderId: order.id,
            receipt: { ...recent.receipt, pendingSync: false },
          });
        }
      } catch (error) {
        if (!(error instanceof PosApiError)) throw error;
        if (error.transient || this.handleBlocking(error)) {
          reachedEnd = false;
          break;
        }
        // Refused for good (for example a ticket type was deleted): keep it and say so.
        await idb.put('outbox', { ...entry, error: { code: error.code, message: error.message } });
        const what =
          entry.kind === 'shift.end'
            ? 'Ending the shift'
            : entry.kind === 'shift.close'
              ? 'Counting the drawer'
              : 'A sale';
        this.set({ notice: `${what} could not sync: ${error.message}` });
      }
    }
    // Synced means: the API is reachable and nothing it would accept is left waiting.
    if (reachedEnd && this.state.online) {
      this.set({ lastSyncAt: new Date().toISOString() });
      await this.saveMeta();
    }
    await this.reloadLocal();
  }

  /** Puts refused entries back in the queue, after the organiser fixed the cause. */
  async retryFailed() {
    for (const entry of this.state.outbox.filter((e) => e.error)) {
      await idb.put('outbox', { ...entry, error: null });
    }
    this.set({ notice: null });
    await this.reloadLocal();
    await this.sync();
  }

  // ── Sales at this POS ─────────────────────────────────────────────────────

  /**
   * Sales at this gate's POS from the API, by every cashier, newest first: the current
   * drawer's, or all. Needs a connection; the device's own unsynced sales are in `recent`.
   */
  async fetchSales(
    scope: 'drawer' | 'all',
  ): Promise<
    { ok: true; sales: PosSale[]; people: Record<string, string> } | { ok: false; message: string }
  > {
    const shiftId = this.state.shift?.id ?? this.state.ended?.id;
    if (scope === 'drawer' && !shiftId) return { ok: true, sales: [], people: {} };
    try {
      const query = scope === 'drawer' ? `?shiftId=${shiftId}` : '';
      const { orders, people } = await this.call<{
        orders: PosApiOrder[];
        people: Record<string, string>;
      }>('GET', `${this.base}/orders${query}`);
      this.set({ people: { ...this.state.people, ...people } });
      return { ok: true, sales: orders.map(saleFromOrder), people };
    } catch (error) {
      if (!(error instanceof PosApiError)) throw error;
      return {
        ok: false,
        message: error.transient
          ? 'Showing this device’s sales only: the full list needs a connection.'
          : error.message,
      };
    }
  }

  // ── Expenses (EXPENSES.md) ────────────────────────────────────────────────

  /**
   * The gate's expenses (this drawer's, or all), and who can approve one here. Needs a
   * connection.
   */
  async fetchExpenses(
    scope: 'drawer' | 'all',
  ): Promise<({ ok: true } & PosExpenses) | { ok: false; message: string }> {
    const shiftId = this.state.shift?.id ?? this.state.ended?.id;
    try {
      const query = scope === 'drawer' && shiftId ? `?shiftId=${shiftId}` : '';
      const result = await this.call<PosExpenses>('GET', `${this.base}/expenses${query}`);
      this.set({ people: { ...this.state.people, ...result.people } });
      return { ok: true, ...result };
    } catch (error) {
      if (!(error instanceof PosApiError)) throw error;
      return {
        ok: false,
        message: error.transient ? 'Expenses need a connection.' : error.message,
      };
    }
  }

  /**
   * Pays cash out of the signed-in person's open drawer, confirmed by a manager's PIN.
   * Online only; the drawer's expected cash drops at once. `clientExpenseId` makes a
   * repeated tap save it once.
   */
  async recordExpense(input: {
    clientExpenseId: string;
    amountMinor: number;
    category: ExpenseCategory;
    paidTo: string;
    note: string;
    approverId: string;
    pin: string;
  }): Promise<ExpenseResult> {
    return this.expenseCall(`${this.base}/expenses`, input);
  }

  /** Voids an expense entered by mistake, with a manager's PIN: the drawer expects it again. */
  async voidExpense(
    expense: Expense,
    input: { reason: string; approverId: string; pin: string },
  ): Promise<ExpenseResult> {
    return this.expenseCall(`${this.base}/expenses/${encodeURIComponent(expense.id)}/void`, input);
  }

  private async expenseCall(path: string, body: unknown): Promise<ExpenseResult> {
    try {
      const { expense } = await this.call<{ expense: Expense }>('POST', path, body);
      // The drawer's expected cash changed.
      await this.refresh();
      return { ok: true, expense };
    } catch (error) {
      if (!(error instanceof PosApiError)) throw error;
      if (error.transient) {
        return { ok: false, code: error.code, message: 'Expenses need a connection.' };
      }
      return {
        ok: false,
        code: error.code,
        message: error.message,
        attemptsLeft: error.attemptsLeft,
      };
    }
  }

  // ── Customers ─────────────────────────────────────────────────────────────

  /**
   * Looks a mobile number up in the organisation's CRM. A returning customer comes back
   * with their name; a new number comes back as null, and the sale creates the customer.
   * Needs a connection: offline, the sale keeps the number and the API matches it when
   * it syncs.
   */
  async lookupCustomer(
    phone: string,
  ): Promise<
    | { ok: true; phone: string; customer: PosCustomer | null }
    | { ok: false; offline: boolean; message: string }
  > {
    try {
      const result = await this.call<{ phone: string; customer: PosCustomer | null }>(
        'GET',
        `${this.base}/customers?phone=${encodeURIComponent(phone)}`,
      );
      return { ok: true, ...result };
    } catch (error) {
      if (!(error instanceof PosApiError)) throw error;
      if (this.handleBlocking(error)) return { ok: false, offline: false, message: error.message };
      return error.transient
        ? {
            ok: false,
            offline: true,
            message: 'Offline: the number is saved with the sale and matched when it syncs.',
          }
        : { ok: false, offline: false, message: error.message };
    }
  }

  // ── Voids and refunds ─────────────────────────────────────────────────────

  /**
   * Voids or refunds a sale made at this POS (backend ADR-0013). Only the person signed
   * in can, if they are an Owner or the event's Event Manager, with their own PIN; it
   * applies at once. A request left waiting from before is approved the same way.
   * Needs a connection.
   */
  async reverse(
    sale: PosSale,
    input: { type: 'void' | 'refund'; reason: string; pin: string },
  ): Promise<
    | { ok: true; approved: boolean }
    | { ok: false; code: string; message: string; attemptsLeft?: number }
  > {
    if (!sale.orderId) {
      return { ok: false, code: 'NOT_SYNCED', message: 'This sale has not synced yet.' };
    }
    try {
      const { order } = await this.call<{ order: PosApiOrder }>(
        'POST',
        `${this.base}/orders/${encodeURIComponent(sale.orderId)}/reversal`,
        input,
      );
      const local = await idb.get<RecentSale>('recent', sale.clientOrderId);
      if (local) {
        await idb.put('recent', {
          ...local,
          status: order.status,
          reversal: order.reversal?.status ?? null,
          reversalType: order.reversal?.type,
        });
      }
      await this.reloadLocal();
      // Stock, bands and the drawer's cash change once it is approved.
      await this.refresh();
      return { ok: true, approved: order.reversal?.status === 'approved' };
    } catch (error) {
      if (!(error instanceof PosApiError)) throw error;
      if (error.transient) {
        return { ok: false, code: error.code, message: 'Voids and refunds need a connection.' };
      }
      return {
        ok: false,
        code: error.code,
        message: error.message,
        attemptsLeft: error.attemptsLeft,
      };
    }
  }

  /**
   * Refunds some of a sale's tickets (PARTIAL_REFUNDS.md): same people and PIN as a void
   * or refund, applied at once. Needs a connection. Returns what to hand back.
   */
  async refundTickets(
    sale: PosSale,
    input: { ticketCodes: string[]; reason: string; pin: string },
  ): Promise<
    | { ok: true; amountMinor: number; final: boolean }
    | { ok: false; code: string; message: string; attemptsLeft?: number }
  > {
    if (!sale.orderId) {
      return { ok: false, code: 'NOT_SYNCED', message: 'This sale has not synced yet.' };
    }
    try {
      const { order, refund } = await this.call<{
        order: PosApiOrder;
        refund: { amountMinor: number };
      }>('POST', `${this.base}/orders/${encodeURIComponent(sale.orderId)}/refunds`, input);
      const local = await idb.get<RecentSale>('recent', sale.clientOrderId);
      if (local) {
        const updated = saleFromOrder(order);
        await idb.put('recent', {
          ...local,
          status: order.status,
          reversal: order.reversal?.status ?? null,
          reversalType: order.reversal?.type,
          receipt: {
            ...local.receipt,
            tickets: updated.receipt.tickets,
            refundedMinor: updated.receipt.refundedMinor,
          },
        });
      }
      await this.reloadLocal();
      // Stock, bands and the drawer's expected cash change at once.
      await this.refresh();
      return { ok: true, amountMinor: refund.amountMinor, final: order.status === 'refunded' };
    } catch (error) {
      if (!(error instanceof PosApiError)) throw error;
      if (error.transient) {
        return { ok: false, code: error.code, message: 'Refunds need a connection.' };
      }
      return {
        ok: false,
        code: error.code,
        message: error.message,
        attemptsLeft: error.attemptsLeft,
      };
    }
  }
}
