# Auth

Clerk handles sign-in. `src/proxy.ts` sends anyone without a session to sign-in, but that is a UX gate only: the API re-checks the token, tenant and event access on every request. The full model is in [backend docs/05-auth-and-tenancy.md](../../backend/docs/05-auth-and-tenancy.md).

## What is built

| Piece                 | Where                                     | Behaviour                                                                                                                   |
| --------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `ClerkProvider`       | `src/app/layout.tsx`                      | Wraps the whole app                                                                                                         |
| Route guard           | `src/proxy.ts`                            | Every route except `/sign-in*` and `/sign-up*` calls `auth.protect()`; no session → redirect to sign-in                     |
| Sign-in               | `src/app/sign-in/[[...sign-in]]/page.tsx` | Clerk `<SignIn>`, inside `<Suspense>` because it reads the URL                                                              |
| Sign-up               | `src/app/sign-up/[[...sign-up]]/page.tsx` | Clerk `<SignUp>`, same pattern. Organisers can self-register                                                                |
| Organisation switcher | Sidebar header                            | Clerk `OrganizationSwitcher` with `hidePersonal`: users always work inside an organisation. Create or switch → `/dashboard` |
| User menu             | Sidebar footer, POS header                | Clerk `UserButton`                                                                                                          |

After sign-in or sign-up, users go to `/dashboard` unless they were heading somewhere else (env `..._FALLBACK_REDIRECT_URL`).

## Organisations and roles (Milestone 1)

| Piece              | Where                                       | Behaviour                                                                                                                       |
| ------------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Organisation guard | `src/proxy.ts`                              | Signed in with no active organisation → `/onboarding` (Clerk `OrganizationList`, no personal account)                           |
| Cashier routing    | `CashierGate` in `src/app/(org)/layout.tsx` | Cashiers opening the organiser panel are sent to `/pos`. Done in the layout, not the proxy, because the role comes from the API |
| Role-aware UI      | Pages, through `getMe()`                    | Hides what a role cannot do (Team management, Settings edits, event changes) using `permissions` from `GET /v1/me`              |

## Calling the API

- `api()` in `src/lib/api/server.ts` runs on the Next.js server only. It gets the session token with Clerk's `auth().getToken()` and sends it as `Authorization: Bearer <token>`.
- The organisation is never sent: the API reads it from the token.
- `NO_ACTIVE_ORGANISATION` redirects to `/onboarding`; `TENANT_SUSPENDED` to `/suspended` (Raveable staff suspended the organisation); `TENANT_DELETED` to `/organisation-deleted`; `PLATFORM_STAFF_ACCOUNT` to `/staff-account`; `401` to sign-in.
- Raveable staff accounts cannot use this app (backend ADR-0011). The API refuses them even without an organisation, and `/onboarding` asks the API first (`redirectStaffAccounts()`), so staff are sent to `/staff-account` before they can create an organisation. Someone who is both staff and an organiser needs two accounts.
- Hidden buttons are for a cleaner UI; the API's `403`/`404` are the real security.

## Rules

- Do not treat the proxy or a hidden button as a security control.
- Do not put secrets in `NEXT_PUBLIC_` variables.
- The POS URL alone grants nothing: the API serves a gate's POS only to people an Owner attached to it ([06 Gate POS](06-gate-pos.md)).
