# Getting started

```bash
cd frontend
nvm use                      # Node 22
pnpm install
cp .env.example .env.local   # then add the same Clerk keys as backend/.env
pnpm dev                     # http://localhost:3000
```

Start the API too ([backend getting started](../../backend/docs/02-getting-started.md)). Open http://localhost:3000: you land on the Clerk sign-in, then create or choose an organisation, then `/dashboard`.

## Prerequisites

| Tool    | Version                                                                 |
| ------- | ----------------------------------------------------------------------- |
| Node.js | 22.12 or newer (`.nvmrc` says 22)                                       |
| pnpm    | 12.18.0. Run `corepack enable` once, or prefix commands with `corepack` |

## Environment (`.env.local`)

| Variable                                          | Value locally                   | Purpose                                                                        |
| ------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`               | From Clerk Dashboard → API keys | Clerk in the browser                                                           |
| `CLERK_SECRET_KEY`                                | From Clerk Dashboard → API keys | Clerk on the server                                                            |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`                   | `/sign-in`                      | Where Clerk sends signed-out users                                             |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL`                   | `/sign-up`                      | Sign-up page                                                                   |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | `/dashboard`                    | After sign-in, when there is no return URL                                     |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | `/dashboard`                    | After sign-up, when there is no return URL                                     |
| `NEXT_PUBLIC_API_URL`                             | `http://localhost:4000`         | Raveable API, called from the Next.js server                                   |
| `API_URL`                                         | Optional                        | Overrides `NEXT_PUBLIC_API_URL` on the server, for example an internal address |
| `NEXT_PUBLIC_ADMIN_URL`                           | `http://localhost:3001`         | The admin console, linked from `/staff-account`                                |

Use the **same Clerk application** as the backend, with Organizations enabled; otherwise the API answers every request with 401. Without Clerk keys, `pnpm dev` runs in Clerk keyless mode with temporary keys in `.clerk/`: the shell renders, but every page that calls the API fails.

`.env.local` is gitignored. `NEXT_PUBLIC_` variables are visible in the browser, so never put a secret in one.

## Scripts

| Command                             | What it does                                          |
| ----------------------------------- | ----------------------------------------------------- |
| `pnpm dev`                          | Dev server on port 3000 with Turbopack                |
| `pnpm build`                        | Production build                                      |
| `pnpm start`                        | Serves the production build                           |
| `pnpm lint`                         | ESLint (Next.js core-web-vitals and TypeScript rules) |
| `pnpm typecheck`                    | `next typegen` then `tsc --noEmit`                    |
| `pnpm test` / `pnpm test:watch`     | Vitest                                                |
| `pnpm format` / `pnpm format:check` | Prettier, with Tailwind class sorting                 |

## Trying the POS offline

The POS service worker runs only in a production build (`pnpm build && pnpm start`). See [07 Offline sync](07-offline-sync.md#trying-it-locally).

## Running with the API

Every organiser page loads its data from the API, so start the backend in another terminal ([backend getting started](../../backend/docs/02-getting-started.md)). If it is down, pages show "This page could not load" with a retry button. The admin console runs on port 3001, so all three can run at once.
