# AGENTS.md

## Codebase Overview

Cromoforte is a full-stack TypeScript web platform for automotive decorative chroming, industrial hard chrome plating, and electroplating in Salvador - BA (with nationwide shipping). It provides an SSR marketing storefront with a guided quote simulator and LGPD-protected 6-stage order tracker, alongside an authenticated `/admin` console for managing quotes, orders, portfolio media, services, testimonials, and company settings.

**Stack**: Node.js (>=22.6), TypeScript 5.8 (ESM/NodeNext), Fastify 5, Drizzle ORM + LibSQL/Turso (SQLite locally), Zod 4, Argon2id (`@node-rs/argon2`), Nodemailer, Vite 8 (client bundles + PWA Service Worker), Lucide icons, and Node native test runner (`tsx --test`).
**Structure**: `api/` (Vercel serverless adapter), `src/config/` (Zod env & company profile), `src/db/` (LibSQL client, Drizzle schema, SQL migrations, seed), `src/shared/` (isomorphic constants, schemas, DTOs), `src/server/` (Fastify app, auth/CSRF/rate-limit middleware, public/admin/page routes, services, modular SSR views), `src/client/` (public lazy modules, admin SPA, Service Worker, modular CSS), `public/` (static assets, PWA manifest/offline page), and `tests/` (unit + HTTP integration tests).

For detailed architecture, see [docs/CODEBASE_MAP.md](docs/CODEBASE_MAP.md).

## Key Commands

- `npm run dev` — Build client + SW and run Fastify server with `tsx watch`
- `npm run typecheck` — Run all three strict TypeScript checks (server, api+tests, client)
- `npm test` — Run unit and HTTP integration tests (`tests/unit/*.test.ts`, `tests/integration/*.test.ts`)
- `npm run build` — Full production build (client Vite bundle, SW IIFE bundle, server `tsc`, PWA icons)
- `npm run db:migrate` / `npm run db:seed` — Run SQL migrations and idempotent seed
