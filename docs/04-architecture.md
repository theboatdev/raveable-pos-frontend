# Frontend architecture

A Next.js 16 App Router app with Cache Components on: pages prerender as static shells, and anything that reads the URL or session streams in inside `<Suspense>`. This keeps pages fast and lets the POS shell be cached for offline use later.

**Before writing Next.js code, read `AGENTS.md`.** Next.js 16 differs from older versions (for example `proxy.ts` replaces `middleware.ts`). The matching docs ship in `node_modules/next/dist/docs/`.

## Folder layout

```
frontend/
├── src/
│   ├── proxy.ts                      Route guard: session, active organisation, event root redirect
│   ├── app/
│   │   ├── layout.tsx                Root: fonts, ClerkProvider, TooltipProvider, metadata
│   │   ├── globals.css               Tailwind 4 + shadcn theme tokens (light and dark)
│   │   ├── sign-in/, sign-up/        Clerk <SignIn>, <SignUp>
│   │   ├── onboarding/               Create or choose an organisation (staff accounts are sent away first)
│   │   ├── staff-account/            For Raveable staff accounts: use the admin console
│   │   ├── suspended/, organisation-deleted/   The organisation was suspended or deleted by Raveable
│   │   ├── (org)/                    Organiser panel (route group: no URL segment)
│   │   │   ├── layout.tsx            Sidebar + breadcrumbs with API data; sends cashiers to /pos
│   │   │   ├── error.tsx             "This page could not load" (usually the API is down)
│   │   │   ├── dashboard/ team/ settings/ customers/ reports/
│   │   │   └── events/               list, new (wizard), [eventId]/<section>
│   │   ├── manifest.ts               PWA manifest for the POS (scope /pos)
│   │   └── pos/                      page.tsx: a cashier's gates; [gateId]/: the till
│   ├── components/
│   │   ├── ui/                       shadcn/ui primitives (generated)
│   │   ├── shell/                    Sidebar, breadcrumb, event switcher
│   │   ├── events/                   Wizard steps, details form, ticket types, gates, status, staff, discounts
│   │   ├── team/  settings/          Team tables and invite form; settings form
│   │   ├── customers/                Filters, customer table, profile and consent, pager
│   │   ├── reports/                  Shifts table with review
│   │   ├── pos/                      The till: provider, heading (POS switcher), drawer, sell screen, receipt, sales list, sync status
│   │   └── page-header.tsx, form-field.tsx, form-status.tsx, submit-button.tsx, confirm-action.tsx,
│   │       download-button.tsx (CSV exports), auto-refresh.tsx (live pages), stat.tsx, notice.tsx
│   ├── hooks/use-mobile.ts           Viewport < 768 px, for the sidebar
│   └── lib/
│       ├── api/server.ts             api(): server-only API client; getMe(), getShellData()
│       ├── api/events.ts             Event page loaders (getEventContext, getTicketTypes, getGates)
│       ├── api/types.ts, errors.ts   API shapes; ApiError and form ActionState
│       ├── actions/                  Server Actions: organisation, team, events, ticket-types, gates (and their POS),
│       │                             orders, customers, shifts, exports
│       ├── pos/                      Till engine: controller.ts, pricing.ts, codes.ts, idb.ts, types.ts
│       ├── format.ts                 Money in minor units, dates, status and role labels
│       ├── zoned-time.ts             Wall time in the organisation's timezone ↔ UTC
│       ├── navigation.ts             Navigation model (pure functions)
│       └── permissions.ts, settings.ts, utils.ts
├── public/sw.js                      POS service worker; public/icons/ for the manifest
├── next.config.ts
├── components.json                   shadcn/ui config
└── vitest.config.mts
```

Import from `src` with the `@/` alias: `import { Badge } from '@/components/ui/badge'`.

## Rendering rules

`next.config.ts` turns on `cacheComponents` and `partialPrefetching`. The code follows these rules so pages still prerender:

1. **Anything that reads the request goes inside `<Suspense>`.** `usePathname()`, `useParams()` and Clerk's `<SignIn>` all read the URL. Examples: `SidebarNav` and `AppBreadcrumb` in the org layout, `GateLabel` in the POS layout.
2. **Give every Suspense boundary a fallback with fixed sizes.** `SidebarNavSkeleton` renders one skeleton row per menu item. Do not use shadcn's `SidebarMenuSkeleton`: it calls `Math.random()`, which blocks prerendering.
3. **Subscribe to browser state with `useSyncExternalStore`,** not `useState` plus `useEffect` (the React hooks lint rule forbids setting state in an effect). Examples: `useIsMobile`, `ConnectionStatus`.
4. **Mark client components with `'use client'`** only where needed: sidebar, breadcrumb, event switcher, forms and tables with actions, POS widgets.

## Data and mutations

The organiser panel never calls the API from the browser; it goes through the Next.js server. The gate POS is the exception: it must work when the server is unreachable, so `PosController` calls the API directly ([07 Offline sync](07-offline-sync.md)).

In the organiser panel:

- **Reading:** async Server Components call `api()` (`src/lib/api/server.ts`), which adds the Clerk session token. Because that reads the session, every such component sits inside `<Suspense>` with a fixed-size fallback, so the static shell still prerenders. `getMe()` and the event loaders use React `cache()`, so a page and its layout share one request.
- **Writing:** forms call Server Actions in `src/lib/actions/`. Each validates what it can (money, dates), calls the API, and on success calls `refresh()` from `next/cache` so the page re-renders with fresh data. Forms use `useActionState`; API validation errors come back as `fieldErrors` keyed by the API's field path, and messages are shown with `FormStatus`.
- **Errors:** an `ApiError` in a Server Action becomes form state. In a page it reaches `(org)/error.tsx`. A 404 on an event shows the event's not-found page. `NO_ACTIVE_ORGANISATION` and 401 redirect.
- **Downloads:** CSV exports go through Server Actions in `src/lib/actions/exports.ts`, each building a fixed API path, so the browser never chooses what is fetched. `DownloadButton` saves the returned text as a file.
- **Live pages:** the event overview and dashboard include `<AutoRefresh>`, which calls `router.refresh()` every 30 or 60 seconds while the tab is visible.
- **Money and time:** prices are integers in minor units (`parseMoney`, `formatMoney`). Event times are typed and shown in the organisation's timezone, whatever the browser's timezone is (`zoned-time.ts`).

## Redirects in `src/proxy.ts`

| Request                                                                           | Result                                                       |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Any route except `/sign-in*`, `/sign-up*`, without a session                      | Clerk redirects to sign-in                                   |
| Signed in without an active organisation (except `/onboarding`, `/staff-account`) | Redirect to `/onboarding`                                    |
| `/events/[eventId]` or `/events/[eventId]/`                                       | Redirect to `/events/[eventId]/overview`                     |
| `/`                                                                               | Redirect to `/dashboard` (`redirects()` in `next.config.ts`) |

The matcher skips Next.js internals and static files. Auth details: [05 Auth](05-auth.md).

## UI kit

- **shadcn/ui** with style `radix-nova`, base colour neutral, CSS variables, Lucide icons (`components.json`). Primitives in `src/components/ui/`: alert, alert-dialog, badge, breadcrumb, button, card, checkbox, dialog, dropdown-menu, input, label, native-select, separator, sheet, sidebar, skeleton, table, textarea, tooltip.
- Add a primitive with `pnpm shadcn add <name>`. Files in `components/ui/` are generated; change them only when you need to, and note why.
- `cn()` comes from the `cn` package (`src/lib/utils.ts`), not the usual clsx + tailwind-merge pair.
- **Tailwind 4**, configured in CSS (`globals.css`), with no `tailwind.config` file. Turbopack runs `@tailwindcss/turbopack` on CSS files. Prettier sorts class names.
- Theme tokens (`--background`, `--primary`, `--sidebar` and so on) are defined for light and `.dark`.

## Adding a page

1. Create `page.tsx` in the right folder ([information architecture](02-information-architecture.md#adding-a-screen)).
2. Export `metadata = { title: '...' }`. The root layout adds " · Raveable".
3. Use `<PageBody>` and `<PageHeader>`, and load data in an async component inside `<Suspense>`.
4. Put anything that reads the URL or session inside `<Suspense>`. Mutations go in `src/lib/actions/`.
