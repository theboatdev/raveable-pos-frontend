# Raveable frontend docs

The organiser panel and the gate POS, in one Next.js 16 app. Organisers manage their organisation and events here, and cashiers sell tickets at `/pos/[gateId]`.

New here? Read the [overview](01-overview.md), then [getting started](03-getting-started.md).

| Doc                                                           | What it covers                                                          |
| ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [01 Overview](01-overview.md)                                 | What this app is, who uses it, what is built                            |
| [02 Information architecture](02-information-architecture.md) | Every route, the two navigation levels, sidebar and breadcrumbs         |
| [03 Getting started](03-getting-started.md)                   | Prerequisites, env, first run, scripts                                  |
| [04 Architecture](04-architecture.md)                         | Folder layout, Next.js 16 rules this app follows, UI kit, adding a page |
| [05 Auth](05-auth.md)                                         | Clerk sign-in, the route guard, organisations                           |
| [06 Gate POS](06-gate-pos.md)                                 | The full-screen POS at `/pos/[gateId]`                                  |
| [07 Offline sync](07-offline-sync.md)                         | How the POS will keep selling offline (Milestone 4)                     |
| [08 Testing and quality](08-testing-and-quality.md)           | Vitest, ESLint, type checking, Prettier                                 |

## Shared docs (backend repo)

The roadmap, product overview, auth model and open questions cover all three apps, so they live in the backend repo:

- [Development roadmap](../../backend/docs/00-development-roadmap.md)
- [Product overview and glossary](../../backend/docs/01-product-overview.md)
- [Auth and tenancy](../../backend/docs/05-auth-and-tenancy.md)
- [API spec](../../backend/docs/08-api-spec.md)
- [Open questions](../../backend/docs/open-questions.md)
