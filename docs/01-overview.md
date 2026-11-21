# Overview

This app has two parts that share sign-in:

| Part            | Path                     | Who                       | Purpose                                                                                           |
| --------------- | ------------------------ | ------------------------- | ------------------------------------------------------------------------------------------------- |
| Organiser panel | Everything except `/pos` | Owners and Event Managers | Set up the organisation, events, ticket types, gates and staff; see orders, customers and reports |
| Gate POS        | `/pos/[gateId]`          | Cashiers                  | Sell tickets at a gate whose POS they are attached to, full screen, on any device                 |

It runs at http://localhost:3000 and calls the Raveable API at `API_URL` (falling back to `NEXT_PUBLIC_API_URL`; http://localhost:4000 locally) from its server.

## Stack

| Concern         | Choice                                                             |
| --------------- | ------------------------------------------------------------------ |
| Framework       | Next.js 16.4 (App Router, Turbopack, Cache Components), React 19.3 |
| Language        | TypeScript, strict                                                 |
| Styling         | Tailwind CSS 4, `tw-animate-css`                                   |
| Components      | shadcn/ui (style `radix-nova`, Radix primitives), Lucide icons     |
| Auth            | Clerk (`@clerk/nextjs` 7)                                          |
| Fonts           | Geist and Geist Mono via `next/font`                               |
| Tests           | Vitest                                                             |
| Package manager | pnpm 12.18.0, Node 22.12+                                          |

## What is built

**Phase 0 (11 Nov 2026):** Clerk sign-in and sign-up, the organiser panel shell (sidebar, organisation and event menus, breadcrumbs), the gate POS shell, and a placeholder page for every planned screen.

**Milestone 1 (14 Nov 2026):**

- No active organisation → `/onboarding` to create or choose one.
- Cashiers are sent to `/pos`, which opens their gate.
- Team: invite staff with a role, change roles, remove members, revoke invitations. Owners set the PIN each Owner and Event Manager voids and refunds with, when inviting them, when giving them the role, or later.
- Settings: organisation profile, currency, timezone, tax, CRM access for Event Managers.
- Dashboard: onboarding checklist for Owners, assigned events for Event Managers.
- The sidebar and breadcrumbs show the real organisation and event names.

**Milestone 2 (14 Nov 2026):**

- Events list with status filter; event switcher fed by the API.
- New event wizard: details → ticket types → gates → review, saved as a Draft after the first step.
- Ticket types, Gates & POS (gates only; pairing is M3) and Event settings (details, status, staff, discount presets, delete).
- Event overview shows a summary until live sales arrive (M6).

**Milestone 3 (14 Nov 2026):** the gate POS sells: device pairing with a one-time code, ticket tiles, cart, discount presets, customer details, cash or card, receipts with ticket codes. Organisers pair and revoke devices on Gates & POS and handle voids and refunds on Orders.

**Milestone 4 (14 Nov 2026):** the POS is an installable PWA that keeps selling offline, with an outbox that syncs without duplicates and a sync indicator ([07 Offline sync](07-offline-sync.md)).

**Milestone 5 (14 Nov 2026):** Customers: search, filters, tags, marketing consent, purchase and attendance history, event attendees, CSV export. The till can record consent.

**Milestone 6 (14 Nov 2026):** the dashboard's sales totals and event cards; the live event overview; shifts and cash-up (opened and closed on the till, reviewed by managers); reports for sales and cash-ups with CSV; the audit log.

**Post-MVP (14 Nov 2026):** works with the platform console: a suspended organisation sees `/suspended` and its tills stop; a deleted one sees `/organisation-deleted`; customer export and offline selling follow the platform's feature flags. Raveable staff accounts are sent to `/staff-account`: staff work only in the admin console. Each organisation's data lives in its own database on the API side, which this app does not need to know about.

**Post-MVP (15 Nov 2026):** each gate's POS is set up by an Owner on Gates & POS (tickets allocated per type, bands, opening cash, who sells there); device pairing is gone. The till shares one cash drawer per gate, shows a shift summary and every sale at the POS, and switches between a person's POS terminals.

The organiser panel has no placeholder pages left. Details per route: [information architecture](02-information-architecture.md#routes).
