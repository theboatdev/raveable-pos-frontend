# Gate POS

The gate POS at `/pos/[gateId]` is where cashiers sell tickets. It is full screen with no organiser navigation, built for a tablet or phone at the gate, and keeps selling offline ([07 Offline sync](07-offline-sync.md)).

## Getting to the till

Each gate has one POS, set up by an Owner on the event's **Gates & POS** page ([backend ADR-0012](../../backend/docs/adr/0012-gate-pos-without-devices.md)): the tickets the gate may sell (per ticket type), the wristbands it holds, the cash its drawer opens with, and the people attached to it. Only attached people can sell at the gate, Owners and Event Managers included. There is no device pairing: an attached person signs in on any browser and opens the POS.

A cashier who signs in (or opens any organiser page) is sent to `/pos`, which reads the gates they are attached to from `GET /v1/me`:

| Gates (in events that are not closed) | `/pos` shows                                 |
| ------------------------------------- | -------------------------------------------- |
| None                                  | "No POS yet"                                 |
| One                                   | Redirects straight to `/pos/[gateId]`        |
| Several                               | A list to choose from, with event and status |

Owners and Event Managers who are attached reach a gate's POS from **Open POS** on Gates & POS. A till attached to several gates switches between them from the header.

| The till shows                     | When                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------- |
| "You are not attached to this POS" | The signed-in person is not attached to this gate (`NOT_ASSIGNED_TO_GATE`) |
| "This gate's POS is not set up"    | No Owner has set it up yet (`POS_NOT_SET_UP`)                              |
| "This organisation is suspended"   | Raveable staff suspended it; stored sales sync after reactivation          |
| "This organisation was deleted"    | Raveable staff deleted it                                                  |
| "Staff accounts cannot sell"       | A Raveable staff account signed in                                         |

## Layout

`src/app/pos/[gateId]/layout.tsx` is the full-screen shell; `page.tsx` renders `PosApp`, which draws the header and the three tabs. Tabs switch in place, not by URL, so they work offline.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Sunset Sessions                  [Sell] [Orders] [Close shift]  (● Online · synced) (user) │
│ North · Kasun (Cashier) · drawer opened 18:02  ⇄                          │
├────────────────────────────────────────────────────┬─────────────────────┤
│ Tickets            230 of 350 bands left · 120 sold │ Current sale  Clear │
│ ┌ General ──────(1)┐ ┌ VIP ──────────────┐          │ General  − 1 +  2,500│
│ │ LKR 2,500        │ │ LKR 6,000         │          │                      │
│ │ 411 left here    │ │ 38 left here      │          │ Subtotal / Discount  │
│ └──────────────────┘ └───────────────────┘          │ Total     LKR 2,500  │
│ Discount  (No discount) (Crew · 10%)                │ [Charge LKR 2,500]   │
│ Customer mobile number (CRM)  [🇱🇰 +94 ▾][077…]     │ Exact cash: 2 taps   │
└────────────────────────────────────────────────────┴─────────────────────┘
```

- **Header:** the event; the gate, who is signed in and their role, and when the drawer opened; the tabs; and one pill for the connection (Online · synced, Online · 3 to sync, Offline · 3 to sync). Tapping the pill syncs now. People attached to several gates switch POS from the ⇄ menu.
- Under 768 px the panels stack and the tabs move under the title.
- Fills the screen exactly (`h-dvh`), no text selection, no pinch-zoom. Printing hides the header.

## The cash drawer

The gate has one cash drawer, shared by everyone selling there ([backend ADR-0014](../../backend/docs/adr/0014-blind-cash-up-and-review-between-drawers.md)):

1. **Open drawer** (on Sell, when none is open): the first cashier counts the cash in the drawer and types it in. The till shows the float the Owner set; if the count is different, it says by how much and the cashier must say why. The manager sees the difference on the cash-up, and the drawer's expected cash starts from the count. Opening needs a connection. If someone else already opened it, the till joins that drawer.
2. Sell.
3. **Close shift** tab: a blind count. The till lists the steps (count all the cash, float included; count the unused bands) and the drawer's sales, voids, refunds and offline sales as counts only. Type the **counted cash** and **bands left**, add a note if something is off, then **Close shift and print report**. Nothing on the screen says what is expected until then. Closing closes the drawer for everyone at the gate, then shows and prints the report: cash at opening, cash sales, cash voided or refunded, card, **expected cash**, counted cash and the **cash difference**; expected and counted bands and the **bands difference**; and sales by ticket type, discounts, voids, refunds and offline sales.
4. **Waiting for a manager.** Until an Owner or the event's Event Manager reviews the closed drawer on the event's **Shifts & cash-up** page (collecting the takings and leaving the float), Sell shows "Waiting for a manager" instead of Open drawer, and the header says the drawer is waiting for review. The till checks every 30 seconds, or on **Check again**. A manager signed in at the till gets a link to the review page.

Closing works offline: it goes through the outbox after the sales made before it, and the till waits for review straight away. The API's expected cash and bands are the official ones; they can differ from the till's if a void or refund is approved later, or another till's offline sales arrive later.

## Selling

1. Tap ticket cards to add them; a card in the sale shows its count. Only the types allocated to this gate are shown. A card shows what is left at this gate: the last count from the API, less this till's unsynced sales and what is in the sale, and never more than the bands left (one band goes with each ticket). Few left shows in amber; none left shows **Sold out** and why. Types not on sale yet or past their sales window are greyed out; so is everything when the event is not On sale or Live.
2. Optionally pick a discount.
3. Optionally type the customer's **mobile number**. The country code defaults to the organisation's; pick another for a number from abroad, or type it with `+` or `00`. Once the number is complete the till looks it up in the CRM:
   - **Returning customer:** their name, orders and events. Their email shows masked (`n•••@gmail.com`); cashiers do not see CRM details.
   - **New customer:** type a name and email if they want. The sale adds them to the CRM.
   - **Offline:** the number goes with the sale and the API matches or creates the customer when it syncs.

   Tick **Customer agrees to receive event news** only when they say yes; it records marketing consent (already agreed shows as ticked). A number that is not complete stops the sale until it is fixed or cleared.

4. **Charge** opens payment. **Exact cash** finishes the sale at once (two taps from the sale). Or tap a round amount or type the cash received to see the change, then **Complete sale**. **Card** records the terminal's optional reference.
5. The receipt lists each ticket's code. **Print** uses the browser's print dialog. If Raveable could not be reached, the receipt says "Saved on device".

Totals use `computeTotals` in `src/lib/pos/pricing.ts`, the same calculation as the API. If the API refuses an online sale (the gate's allocation or bands used up, sold out, prices changed, outside a sales window, the drawer closed by someone else), the sale stays and the message says why; the till refreshes its data.

## Orders, voids and refunds

The **Orders** tab lists every sale at the gate, by any of its cashiers: **This shift** (the open drawer's) or **All**. Each row shows the order, time, items and customer (name, or the end of the number), cash or card, total and status: Paid, Voided, Refunded, Waiting to sync, or (for a request from before) awaiting approval. This till's unsynced sales are on top; without a connection, the list shows this till's own sales. Open a row to see and **Print again** its receipt.

**Void / refund** on a row shows only when the person signed in is an Owner or the event's Event Manager ([backend ADR-0013](../../backend/docs/adr/0013-manager-pin-at-the-till.md)). It needs a connection and a synced sale:

1. Choose **Void** (a mistake; nothing was handed over) or **Refund** (money back), and a reason.
2. Type **your PIN**. The till shows who is signed in; nobody else is chosen. It applies at once: the tickets stop working, the bands and allocation go back, and the till says how much to give back from the drawer (cash) or refund on the terminal (card).

A cashier signed in sees no void or refund button and cannot ask for one. A manager does it by signing in at a till of the gate (they must be attached to its POS), or from the event's **Orders** page (also with their PIN). An Owner sets each manager's PIN on the **Team** page: when inviting them, when giving them the role, or later. Five wrong tries lock it for 15 minutes. A request left waiting from before shows **Approve** on its row; a manager approves it the same way.

## Components

| Component                                  | File                                     | What it does                                                                                                       |
| ------------------------------------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `PosProvider`                              | `src/components/pos/pos-provider.tsx`    | Creates the `PosController` for the gate in the URL; feeds Clerk tokens to it                                      |
| `PosApp`                                   | `src/components/pos/pos-app.tsx`         | Header and tabs; blocked states (not attached, not set up, needs network, …)                                       |
| `PosHeader`                                | `src/components/pos/pos-header.tsx`      | Event, gate, cashier and drawer; Sell / Orders / Close shift; switching POS                                        |
| `SyncStatus`                               | `src/components/pos/sync-status.tsx`     | The connection pill; sync now                                                                                      |
| `SellScreen`                               | `src/components/pos/sell-screen.tsx`     | Ticket cards, discount, customer, current sale                                                                     |
| `CustomerPanel`                            | `src/components/pos/customer-panel.tsx`  | Mobile number with country code, CRM lookup, name, email, consent                                                  |
| `ChargeDialog`                             | `src/components/pos/charge-dialog.tsx`   | Exact cash, quick cash amounts and change, card                                                                    |
| `ReceiptDialog`                            | `src/components/pos/receipt-dialog.tsx`  | Receipt with ticket codes                                                                                          |
| `OrdersTab`                                | `src/components/pos/orders-tab.tsx`      | The POS's orders (this shift or all); reprint                                                                      |
| `ReversalDialog`                           | `src/components/pos/reversal-dialog.tsx` | Void or refund with a reason and the signed-in manager's PIN                                                       |
| `OpenShift`, `DrawerWaiting`, `CloseShift` | `src/components/pos/shift.tsx`           | Opening the drawer with the float counted; waiting for a manager's review; the blind count, closing and the report |
| `PhoneInput`                               | `src/components/phone-input.tsx`         | Country code picker and number, as E.164 (`src/lib/phone.ts`); also on the CRM's customer page                     |
| `PosController`                            | `src/lib/pos/controller.ts`              | The engine: session cache, the drawer, selling, outbox, sync, lookup, voids ([07](07-offline-sync.md))             |
