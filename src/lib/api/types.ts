/**
 * Shapes returned by the Raveable API (backend docs/08-api-spec.md). Dates arrive as
 * ISO strings.
 */

export type Role = 'owner' | 'event_manager' | 'cashier';
export type EventStatus = 'draft' | 'on_sale' | 'live' | 'closed';

export type Permission =
  | 'organisation.read'
  | 'organisation.update'
  | 'team.read'
  | 'team.manage'
  | 'events.read'
  | 'events.create'
  | 'events.manage'
  | 'pos.sell'
  | 'pos.provision'
  | 'customers.read'
  | 'customers.manage'
  | 'reports.read'
  | 'audit.read';

export interface OrganisationSettings {
  currency: string;
  timezone: string;
  tax: { name: string; ratePercent: number; pricesIncludeTax: boolean };
  eventManagersCanSeeCrm: boolean;
  contactEmail: string | null;
  contactPhone: string | null;
  phoneCountryCode: string;
  /** Where customers send bank transfers; shown on the till. */
  bankAccount: BankAccount | null;
}

export interface BankAccount {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
}

export interface Organisation {
  id: string;
  name: string;
  settings: OrganisationSettings;
  createdAt: string;
}

export interface Me {
  userId: string;
  role: Role;
  permissions: Permission[];
  organisation: Organisation;
  /** Platform feature flags set by Raveable staff. */
  features: { offlineSales: boolean; customerExport: boolean };
  assignments: {
    events: { id: string; name: string; status: EventStatus }[];
    gates: {
      id: string;
      name: string;
      eventId: string;
      eventName: string;
      eventStatus: EventStatus;
    }[];
  };
}

export interface OnboardingStep {
  key: 'settings' | 'team' | 'event' | 'ticket_types' | 'gates' | 'on_sale';
  done: boolean;
}

export interface Member {
  userId: string;
  name: string;
  email: string;
  imageUrl: string | null;
  role: Role;
  joinedAt: string;
  isYou: boolean;
  /**
   * Owners and Event Managers void and refund with a PIN an Owner sets (backend
   * ADR-0013): whether it is set. null for Cashiers.
   */
  posPin: { set: boolean; setAt: string | null } | null;
}

export interface Invitation {
  id: string;
  email: string;
  role: Role;
  createdAt: string;
  expiresAt: string | null;
}

export interface DiscountPreset {
  id: string;
  name: string;
  type: 'percent' | 'fixed';
  value: number;
  active: boolean;
}

export interface RaveEvent {
  id: string;
  name: string;
  description: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  allocatedQuota: number;
  status: EventStatus;
  managerIds: string[];
  discountPresets: DiscountPreset[];
  createdAt: string;
  updatedAt: string;
}

export interface TicketType {
  id: string;
  eventId: string;
  name: string;
  priceMinor: number;
  quota: number;
  sold: number;
  salesStartAt: string | null;
  salesEndAt: string | null;
  /** Tickets of this type allocated to gates' POS. */
  allocated: number;
}

/** A gate's POS, set up by an Owner (backend ADR-0012). */
export interface GatePos {
  allocations: { ticketTypeId: string; quantity: number; sold: number }[];
  bandsIssued: number;
  bandsUsed: number;
  bandsLeft: number;
  openingFloatMinor: number;
  provisionedAt: string;
  provisionedBy: string;
  updatedAt: string;
  updatedBy: string;
}

export interface Gate {
  id: string;
  eventId: string;
  name: string;
  /** People attached to the gate's POS: the only ones who can sell there. */
  cashierIds: string[];
  pos: GatePos | null;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: unknown;
  };
}

export type OrderStatus = 'completed' | 'voided' | 'refunded';

export interface Order {
  id: string;
  ref: string;
  eventId: string;
  gateId: string;
  gateName: string;
  shiftId: string | null;
  soldBy: string;
  syncedBy: string;
  soldAt: string;
  receivedAt: string;
  recordedOffline: boolean;
  oversold: boolean;
  outOfDate: boolean;
  lines: {
    ticketTypeId: string;
    name: string;
    unitPriceMinor: number;
    quantity: number;
    totalMinor: number;
    /** Tickets of this line handed back by partial refunds. */
    refundedQuantity?: number;
  }[];
  subtotalMinor: number;
  discount: { name: string; type: 'percent' | 'fixed'; value: number; amountMinor: number } | null;
  tax: { name: string; ratePercent: number; pricesIncludeTax: boolean; amountMinor: number };
  totalMinor: number;
  currency: string;
  payment:
    | { method: 'cash'; tenderedMinor: number; changeMinor: number }
    | { method: 'card'; reference: string | null }
    | { method: 'bank_transfer'; reference: string | null };
  customer: {
    name: string | null;
    phone: string | null;
    email: string | null;
    marketingConsent?: boolean;
  } | null;
  status: OrderStatus;
  reversal: {
    type: 'void' | 'refund';
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    requestedBy: string;
    requestedAt: string;
    decidedBy: string | null;
    decidedAt: string | null;
  } | null;
  tickets: { code: string; ticketTypeId: string; status: 'valid' | 'void' }[];
  /** Partial refunds, oldest first (PARTIAL_REFUNDS.md). */
  refunds: OrderRefund[];
  /** What the refunds handed back, and how many tickets. */
  refundedMinor: number;
  refundedTickets: number;
}

export interface OrderRefund {
  id: string;
  ticketCodes: string[];
  lines: { ticketTypeId: string; name: string; quantity: number; grossMinor: number }[];
  ticketCount: number;
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  amountMinor: number;
  method: Order['payment']['method'];
  reason: string;
  refundedBy: string;
  refundedAt: string;
}

export type Segment = 'repeat' | 'one_time' | 'consented' | 'not_consented';

export interface Customer {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  tags: string[];
  consent: {
    marketing: boolean;
    updatedAt: string | null;
    source: 'pos' | 'organiser' | null;
    updatedBy: string | null;
  };
  orderCount: number;
  totalSpentMinor: number;
  eventIds: string[];
  firstPurchaseAt: string | null;
  lastPurchaseAt: string | null;
  createdAt: string;
}

export interface CustomerPurchase {
  orderId: string;
  ref: string;
  eventId: string;
  eventName: string;
  gateName: string;
  soldAt: string;
  status: OrderStatus;
  totalMinor: number;
  /** Handed back by partial refunds; `tickets` counts those still valid. */
  refundedMinor?: number;
  currency: string;
  tickets: number;
}

export interface Attendee {
  customer: Customer;
  atEvent: { orderCount: number; ticketCount: number; spentMinor: number; firstAt: string | null };
}

/** A session of a gate's cash drawer, shared by the gate's cashiers. */
export interface Shift {
  id: string;
  eventId: string;
  gateId: string;
  gateName: string;
  openedBy: string;
  openedAt: string;
  openingFloatMinor: number;
  /** Cash counted when the drawer opened, and its difference from the float (null: from before counting). */
  openingCountedMinor: number | null;
  openingVarianceMinor: number | null;
  openNote: string | null;
  /** End shift: the drawer took no more sales from then. */
  endedAt: string | null;
  endedBy: string | null;
  /** When the tray was counted, and who entered the count. */
  closedAt: string | null;
  closedBy: string | null;
  /** open → ended (End shift, to count) → closed (counted, to review) → reviewed. */
  status: 'open' | 'ended' | 'closed' | 'reviewed';
  orderCount: number;
  ticketCount: number;
  cashSalesMinor: number;
  cardSalesMinor: number;
  transferSalesMinor: number;
  /** Cash paid out of the drawer as expenses; already taken off expected cash. */
  cashExpensesMinor: number;
  expenseCount: number;
  expectedCashMinor: number;
  countedCashMinor: number | null;
  varianceMinor: number | null;
  bandsIssued: number;
  bandsUsed: number;
  expectedBandsLeft: number;
  countedBandsLeft: number | null;
  bandsVariance: number | null;
  /** Per ticket type: one band per ticket allocated, less sold, and the End shift count (BANDS.md). */
  bands?: {
    ticketTypeId: string;
    name: string;
    issued: number;
    used: number;
    expectedLeft: number;
    counted: number | null;
    variance: number | null;
  }[];
  closeNote: string | null;
  review: { by: string; at: string; note: string | null } | null;
  eventName?: string;
}

export interface SalesFigures {
  orderCount: number;
  ticketCount: number;
  revenueMinor: number;
}

export interface EventOverview {
  event: {
    id: string;
    name: string;
    status: EventStatus;
    capacity: number;
    allocatedQuota: number;
    startsAt: string;
    endsAt: string;
  };
  totals: SalesFigures & {
    discountMinor: number;
    taxMinor: number;
    offlineCount: number;
    oversoldCount: number;
    ticketsSold: number;
    reversed: Partial<
      Record<
        'voided' | 'refunded' | 'partiallyRefunded',
        { orderCount: number; amountMinor: number }
      >
    >;
    pendingReversals: number;
    /** Expenses paid out of drawers, kept apart from revenue, and revenue less them. */
    expensesMinor: number;
    netAfterExpensesMinor: number;
  };
  expenses: ExpenseTotals;
  byTicketType: {
    ticketTypeId: string;
    name: string;
    quota: number;
    sold: number;
    grossMinor: number;
  }[];
  byGate: (SalesFigures & {
    gateId: string;
    name: string;
    /** Null until an Owner sets up the gate's POS. */
    pos: {
      bandsIssued: number;
      bandsUsed: number;
      bandsLeft: number;
      allocations: GatePos['allocations'];
      cashierIds: string[];
      /** Attached people whose POS reached Raveable in the last two minutes. */
      sellingNow: string[];
      /** Open drawers: one per cashier selling there (backend ADR-0014). */
      drawers: { id: string; openedBy: string; openedAt: string; expectedCashMinor: number }[];
    } | null;
  })[];
  byCashier: (SalesFigures & { userId: string })[];
  byPayment: {
    method: 'cash' | 'card' | 'bank_transfer';
    orderCount: number;
    revenueMinor: number;
  }[];
}

export interface Dashboard {
  currency: string;
  totals: { today: SalesFigures; last7Days: SalesFigures; allTime: SalesFigures };
  counts: { live: number; onSale: number; draft: number };
  events: {
    id: string;
    name: string;
    status: EventStatus;
    venue: string;
    startsAt: string;
    endsAt: string;
    capacity: number;
    ticketCount: number;
    revenueMinor: number;
    todayRevenueMinor: number;
  }[];
}

export interface SalesRow {
  day: string;
  eventId: string;
  eventName: string;
  orderCount: number;
  ticketCount: number;
  grossMinor: number;
  discountMinor: number;
  taxMinor: number;
  revenueMinor: number;
  cashMinor: number;
  cardMinor: number;
  transferMinor: number;
  reversedCount: number;
  /** Whole orders voided or refunded, plus what partial refunds handed back. */
  reversedMinor: number;
  /** Orders still completed with some tickets refunded. */
  partialRefundCount: number;
  /** Expenses paid that day (beside sales, not in them), and revenue less them. */
  expenseCount: number;
  expensesMinor: number;
  netAfterExpensesMinor: number;
}

export interface SalesReport {
  from: string;
  to: string;
  timezone: string;
  currency: string;
  rows: SalesRow[];
  totals: Omit<SalesRow, 'day' | 'eventId' | 'eventName'>;
}

export interface AuditEntry {
  id: string;
  at: string;
  scope: 'organisation' | 'platform';
  action: string;
  target: { type: string; id: string | null; label?: string | null };
  actorId: string;
  actorRole: string;
  details: Record<string, unknown>;
  requestId: string | null;
}

/** Cash paid out of a drawer at the till (EXPENSES.md in the folder that holds the apps). */
export type ExpenseCategory =
  'supplies' | 'transport' | 'staff' | 'food_drink' | 'repairs' | 'other';

export interface Expense {
  id: string;
  clientExpenseId: string;
  eventId: string;
  gateId: string;
  gateName: string;
  /** The drawer the cash came out of. */
  shiftId: string;
  amountMinor: number;
  currency: string;
  category: ExpenseCategory;
  paidTo: string;
  note: string | null;
  /** Whose drawer paid it, and the manager whose PIN confirmed it. */
  recordedBy: string;
  approvedBy: string;
  spentAt: string;
  status: 'recorded' | 'voided';
  void: { by: string; at: string; reason: string } | null;
}

/** Counted (not voided) expenses, in all and by category. */
export interface ExpenseTotals {
  count: number;
  amountMinor: number;
  byCategory: { category: ExpenseCategory; count: number; amountMinor: number }[];
}
