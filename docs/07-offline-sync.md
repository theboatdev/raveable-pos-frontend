# Offline sync

The gate POS keeps selling when the network drops. Sales made without a connection wait in an outbox on the device and sync when it returns. Built in Milestone 4; the trust model is in [backend ADR-0006](../../backend/docs/adr/0006-pos-devices-and-offline-sales.md).

## How it works

```
Complete sale
   │
   ├─ API reachable ──► POST /v1/pos/orders (recordedOffline: false)
   │                       ├─ 201 ─► receipt
   │                       ├─ 409 SOLD_OUT / SALE_OUT_OF_DATE … ─► message, cart kept, refresh
   │                       └─ no answer ─┐
   │                                     ▼
   └─ unreachable ───────────────► outbox (IndexedDB), recordedOffline: true ─► receipt "Saved on device"
                                         │
             every 30 s, on "online", or ⟳ ─► sync oldest first ─► 201 or 200 duplicate ─► removed from outbox
```

- **The till runs in the browser.** `PosController` (`src/lib/pos/controller.ts`) calls the API directly with the Clerk session token, because the Next.js server may be unreachable too. React reads its state with `useSyncExternalStore`.
- **Cached session.** `GET /v1/pos/session` (ticket types, prices, discount presets, tax, event status) is stored in IndexedDB and refreshed every 30 seconds. A till that has loaded once can start offline.
- **Online or offline** is decided by actual API results, not `navigator.onLine`.
- **Closing the drawer too.** Closing the gate's drawer is queued in the same outbox, after the sales made before it. Opening the drawer needs a connection, because it is shared by the gate's cashiers ([backend ADR-0012](../../backend/docs/adr/0012-gate-pos-without-devices.md)).
- **Ids made on the till.** Each sale gets a UUID (`clientOrderId`) and one ticket code per ticket (`src/lib/pos/codes.ts`) before it is sent, so the receipt is complete offline and a retried sale is saved once.

## Rules

| Question                                   | Answer                                                                                                                                                                                                                                        |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overselling across offline tills           | Each till sells only what it last knew the gate had left (tickets and bands), less its own unsynced sales. The API keeps offline sales even past an allocation, the bands or a quota and marks them `oversold`; organisers see that on Orders |
| Saving a synced sale twice                 | Impossible: the API has a unique index on `clientOrderId` and returns the first order for repeats                                                                                                                                             |
| A response lost after the API saved a sale | The sale goes to the outbox anyway; the next sync gets `200 duplicate` and clears it                                                                                                                                                          |
| Prices changed while offline               | The sale keeps the price charged; the API marks it `outOfDate`                                                                                                                                                                                |
| How long a till may stay offline           | 24 hours since it last reached the API (`offlineLimitHours`); then it stops selling until it reconnects                                                                                                                                       |
| Offline selling turned off by the platform | The session's `offlineLimitHours` is 0, so the till sells only while it reaches the API (feature flag `offlineSales`)                                                                                                                         |
| Clerk session expired offline              | Selling continues from the cache; the person signed in when a sale was made is recorded (`soldBy`). Syncing waits until someone is signed in again                                                                                            |
| Removed from the gate's POS                | Sync is refused (`NOT_ASSIGNED_TO_GATE`); the outbox stays and syncs if the person is attached again                                                                                                                                          |
| A sale the API refuses for good            | For example its ticket type was deleted. It stays in the outbox, marked; the till shows it and offers **Retry**                                                                                                                               |

## Where things are stored

| Store                          | Key                                                   | Holds                                                                                      |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `localStorage`                 | `raveable.pos.cashier`                                | The last signed-in person, for offline sales                                               |
| IndexedDB `raveable-pos`, `kv` | `session:<gateId>`, `meta:<gateId>`, `shift:<gateId>` | Cached session; last contact and sync times; the gate's open drawer and its running totals |
| IndexedDB `outbox`             | `clientOrderId`, or `shift-close:<id>`                | Unsynced sales (**including customer details**) and drawer closes, until they sync         |
| IndexedDB `recent`             | `clientOrderId`                                       | The last 30 receipts made on this till (no customer details)                               |

Clearing the site's data on a till deletes unsynced sales. The sync indicator shows how many are waiting.

## Installing and caching

- `src/app/manifest.ts` makes the POS installable ("Raveable POS", scope and start URL `/pos`). Icons are in `public/icons/`.
- `public/sw.js`, registered with scope `/pos` by `RegisterServiceWorker` **in production builds only**:
  - POS pages: network first, falling back to the last copy; opening `/pos` offline goes to the last gate used.
  - `/_next/static/*`: cache first.
  - Clerk's browser script: cached, refreshed in the background.
  - API calls are never cached.
- `next.config.ts` serves `sw.js` with `Cache-Control: no-cache` so fixes reach tills. Bump `VERSION` in `sw.js` to drop old caches.

## Trying it locally

The service worker only runs in a production build:

```bash
pnpm build && pnpm start
```

Open a gate's POS once online, then in the browser's dev tools set the network to Offline (or stop the API) and keep selling. Bring it back and watch "N to sync" drain.
