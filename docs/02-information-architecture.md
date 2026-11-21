# Information architecture

The organiser panel has two levels. **Organisation** pages span all events; **event** pages are scoped to one event. The sidebar, breadcrumbs and URL always show which level you are on. The gate POS sits outside both levels, with no organiser navigation.

The model lives in `src/lib/navigation.ts` as pure functions, covered by `src/lib/navigation.test.ts`.

## Routes

Every page is built and loads its data from the API. "Built in" is the milestone that delivered it.

### Organisation level

| Path                      | Screen    | What it does                                                                                                                                                                                                              | Built in |
| ------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `/`                       | —         | Redirects to `/dashboard`                                                                                                                                                                                                 | Phase 0  |
| `/dashboard`              | Dashboard | Onboarding checklist for Owners; today, 7-day and all-time totals; live and upcoming event cards                                                                                                                          | M1, M6   |
| `/events`                 | Events    | Events the user may access, filterable by status: Draft, On sale, Live, Closed                                                                                                                                            | M2       |
| `/events/new`             | New event | Wizard: details → ticket types → gates → review. `?eventId=&step=` keeps the place; Draft after step 1                                                                                                                    | M2       |
| `/customers`              | Customers | One profile per person across all events. Search; filter by event, tag or segment; export to CSV                                                                                                                          | M5       |
| `/customers/[customerId]` | Customer  | Contact details, tags, marketing consent, purchases and attended events                                                                                                                                                   | M5       |
| `/reports`                | Reports   | Sales by day and event, cash-ups (both as CSV), audit log for Owners                                                                                                                                                      | M6       |
| `/team`                   | Team      | Invite staff, set roles (Owner, Event Manager, Cashier), remove members. Owners manage; Event Managers read. Owners set the void and refund PIN of each Owner and Event Manager (when inviting, when promoting, or later) | M1       |
| `/settings`               | Settings  | Organisation profile, currency, timezone, tax, phone country code, CRM access for Event Managers                                                                                                                          | M1       |

### Event level

| Path                             | Screen           | What it does                                                                                                                                                                     | Built in |
| -------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `/events/[eventId]`              | —                | Redirects to `/events/[eventId]/overview` (in `src/proxy.ts`)                                                                                                                    | Phase 0  |
| `/events/[eventId]/overview`     | Overview         | Live sales against capacity by ticket type, gate, cashier and payment method; each gate's bands, drawer and who is selling. Refreshes every 30 s                                 | M6       |
| `/events/[eventId]/ticket-types` | Ticket types     | Name, price, quota, sales window, valid gates, sold. Total quotas cannot exceed event capacity                                                                                   | M2       |
| `/events/[eventId]/gates`        | Gates & POS      | Add, rename and delete gates; each gate's POS: allocations, bands, opening cash, who sells (set up by Owners)                                                                    | M2, M3   |
| `/events/[eventId]/orders`       | Orders           | Sales with filters; order details; void or refund with the manager’s PIN; old requests approved (with the PIN) or rejected                                                       | M3       |
| `/events/[eventId]/shifts`       | Shifts & cash-up | Each gate's cash drawers: cash counted at opening, cash and card sales, expected and counted cash and bands, variances; review closed ones (the gate's next drawer waits for it) | M6       |
| `/events/[eventId]/attendees`    | Attendees        | The customer database filtered to this event, with what each person bought here; CSV                                                                                             | M5       |
| `/events/[eventId]/settings`     | Event settings   | Details, capacity, status changes, staff assignments (managers, cashiers per gate), discount presets, delete Draft                                                               | M2       |

### Outside the panel

| Path                    | Screen                                                                                                 | Milestone |
| ----------------------- | ------------------------------------------------------------------------------------------------------ | --------- |
| `/sign-in`, `/sign-up`  | Clerk sign-in and sign-up                                                                              | Built     |
| `/onboarding`           | Create or choose an organisation (Clerk `OrganizationList`)                                            | Built     |
| `/suspended`            | The organisation is suspended by Raveable staff; switch organisation or contact support                | Post-MVP  |
| `/organisation-deleted` | The organisation was deleted by Raveable staff; switch organisation or create one                      | Post-MVP  |
| `/staff-account`        | The account is Raveable platform staff, which cannot use this app; link to the admin console, sign out | Post-MVP  |
| `/pos`                  | A cashier's gates: opens the only one, or lets them choose                                             | Built     |
| `/pos/[gateId]`         | Gate POS ([details](06-gate-pos.md)): the drawer, selling, sales list, offline                         | Built     |

`new` is reserved under `/events`: `/events/new` is an organisation-level page, not an event with id `new`.

## Sidebar

`src/components/shell/app-sidebar.tsx`. One sidebar, with a different menu per level. It collapses to icons (`collapsible="icon"`), toggles with ⌘B / Ctrl+B, and remembers open or collapsed in the `sidebar_state` cookie for 7 days. On screens narrower than 768 px it opens as a slide-over sheet.

| Part        | Organisation level                                    | Event level                                                                        |
| ----------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Header      | Clerk `OrganizationSwitcher` (no personal account)    | Same                                                                               |
| Top of menu | —                                                     | Event switcher, then "All events" back to `/events`                                |
| Menu        | Dashboard, Events, Customers, Reports, Team, Settings | Overview, Ticket types, Gates & POS, Orders, Shifts & cash-up, Attendees, Settings |
| Footer      | Clerk `UserButton` with name                          | Same                                                                               |

The event switcher lists the events from `GET /v1/events` (only those the user may access; closed events are hidden unless current), with links to all events and a new event.

## Breadcrumbs

`buildBreadcrumbs(pathname, labels)` builds the trail shown in the header.

| Where             | Trail                                          |
| ----------------- | ---------------------------------------------- |
| Organisation page | Organisation › Team                            |
| New event         | Organisation › Events › New event              |
| Customer detail   | Organisation › Customers › Customer            |
| Event page        | Organisation › Events › _Event name_ › Section |

The organisation crumb shows the organisation's name and links to `/dashboard`; "Events" links to `/events`, and the event name to its Overview. The current page is not a link. While names load, or if the API is down, they show as "Organisation" and "Event".

## Adding a screen

1. Add the page under `src/app/(org)/...` (organisation level) or `src/app/(org)/events/[eventId]/...` (event level).
2. Add its key and title to `ORG_NAV` or `EVENT_SECTIONS` in `src/lib/navigation.ts`, and its icon in `app-sidebar.tsx`.
3. Add a test case to `src/lib/navigation.test.ts`.
4. Add it to the route tables above.
