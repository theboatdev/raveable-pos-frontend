import type { EventStatus, OrganisationSettings } from '@/lib/api/types';

/** What the gate's drawer has taken so far (GET …/session, `openShift.summary`). */
export interface ShiftSummary {
  byTicketType: { ticketTypeId: string; name: string; tickets: number; grossMinor: number }[];
  cash: { orderCount: number; totalMinor: number };
  card: { orderCount: number; totalMinor: number };
  bankTransfer: { orderCount: number; totalMinor: number };
  /** Cash paid out of this drawer as expenses (EXPENSES.md). */
  expenses?: { count: number; amountMinor: number };
  discountMinor: number;
  offlineCount: number;
  reversed: Partial<
    Record<'voided' | 'refunded' | 'partiallyRefunded', { orderCount: number; amountMinor: number }>
  >;
  /** Cash sales voided or refunded: that cash is not in the drawer. */
  cashReversedMinor: number;
  pendingReversals: number;
}

/**
 * The signed-in person's own cash drawer: one tray per cashier (backend ADR-0014). Opened
 * by counting the float in their tray, ended at once with End shift, counted later
 * (blind: the till shows no expected figures until it is counted). Figures are the API's,
 * plus this device's sales that have not synced yet.
 */
export interface DrawerShift {
  id: string;
  openedBy: string;
  openedAt: string;
  /** Set by End shift; the drawer then waits to be counted. */
  endedAt: string | null;
  /** What the Owner set, and what was counted when the drawer opened (null: from before counting). */
  openingFloatMinor: number;
  openingCountedMinor: number | null;
  openingVarianceMinor: number | null;
  openNote: string | null;
  orderCount: number;
  ticketCount: number;
  cashSalesMinor: number;
  cardSalesMinor: number;
  transferSalesMinor: number;
  /** Cash paid out as expenses, already taken off expected cash. */
  cashExpensesMinor?: number;
  expenseCount?: number;
  expectedCashMinor: number;
  bandsIssued: number;
  bandsUsed: number;
  expectedBandsLeft: number;
  /** Bands counted at End shift: their total, and per ticket type (BANDS.md). */
  countedBandsLeft: number | null;
  bandCounts?: BandCount[] | null;
  summary: ShiftSummary;
}

/** GET /v1/pos/gates/:gateId/session: everything the till sells from, cached on the device. */
export interface PosSession {
  gate: { id: string; name: string };
  /** The gate's wristbands (one per ticket) and the cash its drawer opens with. */
  pos: { bandsIssued: number; bandsUsed: number; bandsLeft: number; openingFloatMinor: number };
  event: {
    id: string;
    name: string;
    status: EventStatus;
    selling: boolean;
    startsAt: string;
    endsAt: string;
  };
  organisation: {
    name: string;
    currency: string;
    timezone: string;
    tax: OrganisationSettings['tax'];
    phoneCountryCode: string;
    bankAccount: OrganisationSettings['bankAccount'];
  };
  /** Ticket types allocated to this gate. `remaining` is this gate's, within the quota. */
  ticketTypes: {
    id: string;
    name: string;
    priceMinor: number;
    allocated: number;
    sold: number;
    remaining: number;
    salesStartAt: string | null;
    salesEndAt: string | null;
  }[];
  discountPresets: { id: string; name: string; type: 'percent' | 'fixed'; value: number }[];
  /** canApprove: an Owner or the event's Event Manager, the only ones who void and refund (with their PIN). */
  user: { userId: string; role: string; canApprove: boolean };
  serverTime: string;
  offlineLimitHours: number;
  /** The signed-in person's open drawer at this gate, if any. */
  openShift: DrawerShift | null;
  /** Their drawer that has ended and waits to be counted; no new one opens until it is. */
  endedShift: DrawerShift | null;
  /** Drawers open at the gate, theirs included: the last to end counts the gate's bands. */
  gateDrawersOpen: number;
}

/** A gate POS the signed-in person is attached to (GET /v1/pos/gates). */
export interface MyPos {
  id: string;
  name: string;
  eventId: string;
  eventName: string;
  eventStatus: EventStatus;
  selling: boolean;
  drawerOpen: boolean;
}

/**
 * A CRM customer found by mobile number at the till (GET …/customers?phone=): enough to
 * greet and confirm them. The email is masked; cashiers have no CRM access.
 */
export interface PosCustomer {
  id: string;
  name: string | null;
  phone: string;
  emailHint: string | null;
  marketingConsent: boolean;
  orderCount: number;
  eventCount: number;
  lastPurchaseAt: string | null;
}

/**
 * What the till shows once the tray is counted, and prints: never before (a blind count).
 * Bands are there when this drawer was the gate's last to end. The API's figures are the
 * official ones.
 */
export interface CashUpSummary {
  openedAt: string;
  openingFloatMinor: number;
  openingCountedMinor: number | null;
  cashSalesMinor: number;
  cardSalesMinor: number;
  transferSalesMinor: number;
  /** Cash paid out as expenses, already taken off expected cash. */
  cashExpensesMinor?: number;
  expenseCount?: number;
  orderCount: number;
  ticketCount: number;
  summary: ShiftSummary;
  expectedCashMinor: number;
  countedCashMinor: number;
  varianceMinor: number;
  expectedBandsLeft: number;
  countedBandsLeft: number | null;
  bandsVariance: number | null;
  /** Per ticket type, once counted: shown on the tray report (BANDS.md). */
  bandsByType?: { name: string; expectedLeft: number; counted: number; variance: number }[];
}

/** Body of POST /v1/pos/gates/:gateId/orders. */
export interface OrderPayload {
  clientOrderId: string;
  soldAt: string;
  recordedOffline: boolean;
  soldBy?: string;
  lines: { ticketTypeId: string; quantity: number; unitPriceMinor: number }[];
  discount: { presetId: string; name: string; type: 'percent' | 'fixed'; value: number } | null;
  tax: { name: string; ratePercent: number; pricesIncludeTax: boolean };
  totalMinor: number;
  payment:
    | { method: 'cash'; tenderedMinor: number }
    | { method: 'card' | 'bank_transfer'; reference: string };
  customer: { phone: string; name: string; email: string; marketingConsent: boolean } | null;
  ticketCodes: string[];
  shiftId: string | null;
}

/** What the cashier hands the customer; built from the API's order or, offline, locally. */
export interface Receipt {
  clientOrderId: string;
  ref: string;
  soldAt: string;
  currency: string;
  lines: { name: string; quantity: number; unitPriceMinor: number; ticketTypeId?: string }[];
  subtotalMinor: number;
  discount: { name: string; amountMinor: number } | null;
  tax: { name: string; ratePercent: number; inclusive: boolean; amountMinor: number };
  totalMinor: number;
  payment:
    | { method: 'cash'; tenderedMinor: number; changeMinor: number }
    | { method: 'card' | 'bank_transfer'; reference: string };
  /** `ticketTypeId` and `status` come with sales the API listed (not offline receipts). */
  tickets: { code: string; name: string; ticketTypeId?: string; status?: 'valid' | 'void' }[];
  /** Handed back by partial refunds, when the API listed it (PARTIAL_REFUNDS.md). */
  refundedMinor?: number;
  /** Saved on the device, not yet confirmed by the API. */
  pendingSync: boolean;
}

/**
 * Work waiting in the outbox (IndexedDB), sent oldest first: sales, and closing the
 * drawer. Sales hold customer details until they sync. (Opening the drawer needs a
 * connection, so it is never queued.)
 */
export type OutboxEntry = {
  /** Queue key: the sale's clientOrderId, or `shift-close:<id>`. */
  clientOrderId: string;
  gateId: string;
  eventId: string;
  createdAt: string;
  /** Set when the API refused it for a reason a retry will not fix. */
  error: { code: string; message: string } | null;
} & (
  | { kind?: 'order'; payload: OrderPayload }
  | {
      /** End shift: the drawer takes no more sales. Says who, as the outbox may sync it after they signed out. */
      kind: 'shift.end';
      shiftId: string;
      payload: {
        endedAt: string;
        endedBy?: string;
        /** Bands left per ticket type (BANDS.md); `countedBandsLeft` is their total. */
        countedBands?: BandCount[];
        countedBandsLeft: number | null;
      };
    }
  | {
      /** The tray counted at the till (after End shift). */
      kind: 'shift.close';
      shiftId: string;
      payload: {
        closedAt: string;
        countedCashMinor: number;
        countedBy?: string;
        note: string;
      };
    }
);

/** A sale waiting in the outbox (not a drawer's end or count). */
export const isSale = (
  entry: OutboxEntry,
): entry is Extract<OutboxEntry, { payload: OrderPayload }> =>
  entry.kind === undefined || entry.kind === 'order';

/** A sale at this POS: from this device's history, or the API's list for the gate. */
export interface PosSale {
  clientOrderId: string;
  gateId: string;
  eventId: string;
  receipt: Receipt;
  orderId: string | null;
  reversal: 'pending' | 'approved' | 'rejected' | null;
  /** Who sold it (user id), when known. */
  soldBy?: string;
  /** The API's order status, when known. */
  status?: 'completed' | 'voided' | 'refunded';
  /** The customer's name and the end of their number, when the API listed it. */
  customer?: { name: string | null; phone: string | null } | null;
  /** Void or refund, when one was asked for. */
  reversalType?: 'void' | 'refund';
}

/** This device's own history: its last sales, without customer details. */
export type RecentSale = PosSale;

/** An order as GET /v1/pos/gates/:gateId/orders returns it (the fields the till uses). */
export interface PosApiOrder {
  id: string;
  clientOrderId: string;
  ref: string;
  eventId: string;
  gateId: string;
  soldBy: string;
  soldAt: string;
  status: 'completed' | 'voided' | 'refunded';
  lines: { ticketTypeId: string; name: string; unitPriceMinor: number; quantity: number }[];
  subtotalMinor: number;
  discount: { name: string; amountMinor: number } | null;
  tax: { name: string; ratePercent: number; pricesIncludeTax: boolean; amountMinor: number };
  totalMinor: number;
  currency: string;
  payment:
    | { method: 'cash'; tenderedMinor: number; changeMinor: number }
    | { method: 'card' | 'bank_transfer'; reference: string | null };
  reversal: {
    type: 'void' | 'refund';
    status: 'pending' | 'approved' | 'rejected';
    reason: string;
  } | null;
  customer: { name: string | null; phone: string | null } | null;
  tickets: { code: string; ticketTypeId: string; status: 'valid' | 'void' }[];
  refundedMinor?: number;
  refundedTickets?: number;
}

/** GET /v1/pos/gates/:gateId/expenses: the gate's expenses and who can approve one. */
export interface PosExpenses {
  expenses: import('@/lib/api/types').Expense[];
  people: Record<string, string>;
  /** Owners and the event's Event Managers who have a PIN. */
  approvers: { userId: string; name: string }[];
}

/** Wristbands left of one ticket type, counted at End shift (BANDS.md). */
export interface BandCount {
  ticketTypeId: string;
  counted: number;
}
