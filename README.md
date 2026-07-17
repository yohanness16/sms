# BunaBiz

Multi-tenant, cloud-native ERP for Ethiopian SMEs — cafés, shops, and restaurants.
Offline-first POS, ETR-compliant VAT fiscal receipts, a tamper-evident audit ledger,
and Amharic/English support.

> See [`docs/blueprint.html`](docs/blueprint.html) for the full architecture & market plan.

## Stack

- **API:** NestJS (Node) + Prisma + PostgreSQL
- **DB:** PostgreSQL 16 with Row-Level Security for tenant isolation
- **Monorepo:** pnpm workspaces + Turborepo
- **Packages:** `domain` (types/audit ledger), `db` (Prisma), `fiscal` (ERCA adapter)

## Project layout

```
apps/api      NestJS API (auth, products, sales, sync, dashboard, audit, fiscal)
packages/db   Prisma schema, migrations, RLS policies, seed
packages/domain  Domain types, enums, hash-chained audit ledger
packages/fiscal   Swappable ERCA fiscalization adapter (stub)
infra/docker  Local Postgres + API compose
```

## Status

Backend API MVP in progress — see commit history and `docs/WHAT-IS-DONE.md`
(generated at the end of v1).
