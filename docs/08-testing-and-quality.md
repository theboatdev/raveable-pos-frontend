# Testing and code quality

Run these before you push:

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

The repo still has `.github/workflows/ci.yml`, which runs the same steps on GitHub. GitHub Actions is not in use for Raveable (the backend's workflow was removed), so run the checks locally.

## Tests (Vitest)

- Files: `src/**/*.test.ts` and `src/**/*.test.tsx`.
- Environment: Node (no browser). The `@/` alias works in tests.
- Logic lives in pure functions so it can be tested without a browser. Navigation is the example.

`src/lib/navigation.test.ts` covers:

| Function           | Cases                                                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `getNavContext`    | Organisation pages, including `/customers/[id]`; `/events` and `/events/new` stay organisation level; `/events/[id]/gates` is event level |
| `eventNav`         | Builds all seven event section URLs in order                                                                                              |
| `buildBreadcrumbs` | Full trail inside an event with real names; short trail at organisation level                                                             |

`src/lib/zoned-time.test.ts` covers converting event times between the organisation's timezone and UTC (including daylight saving), and `src/lib/format.test.ts` covers money parsing and formatting in minor units.

`src/lib/pos/` is tested too:

| File                 | Covers                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pricing.test.ts`    | Order totals, with the same fixtures as the backend's `test/domain.test.js`                                                                                                                                                                                                                                                                                                                                        |
| `codes.test.ts`      | Ticket codes and receipt references                                                                                                                                                                                                                                                                                                                                                                                |
| `controller.test.ts` | Selling online with no pairing; offline sale kept and synced; lost response not duplicated; 24-hour limit; blocked states keep the outbox; selling needs the gate's drawer; opening it needs a connection; joining a drawer another cashier opened; selling and closing offline, synced in order; letting go of a drawer closed elsewhere; the POS sales list; `withPending`. Uses `fake-indexeddb` and a fake API |

API behaviour is tested in the backend. Components have no tests yet. Adding them needs a DOM environment (for example jsdom) in `vitest.config.mts`.

## Lint (ESLint 9)

`eslint.config.mjs` uses `eslint-config-next`: the core-web-vitals rules plus the TypeScript rules. It ignores `.next/`, `out/`, `build/` and `next-env.d.ts`.

## Type checking

`pnpm typecheck` runs `next typegen` first. That generates route types such as `LayoutProps<'/'>`, used in the root layout. Then it runs `tsc --noEmit` in strict mode.

## Formatting (Prettier)

Single quotes, trailing commas, 100-character lines, Tailwind classes sorted by `prettier-plugin-tailwindcss`. `pnpm format` fixes everything.
