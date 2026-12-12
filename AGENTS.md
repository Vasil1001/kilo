# AGENTS.md — Coding & Verification Rules for Kilo

Always read `PROJECT.md` for product/domain requirements and `TASKS.md` for current milestone status before writing code.

## 1. Execution Style
- During **Milestones 1–3**, work autonomously through the requested milestone in one cohesive pass—do not pause after tiny sub-files unless blocked by a missing secret or failing unresolvable environment tool.
- Only check off a box (`[x]`) in `TASKS.md` AFTER running the milestone's verification commands and observing them pass.

## 2. Monorepo & Tooling Standards
- Package manager: **pnpm** workspaces (`@kilo/shared`, `@kilo/api`, `@kilo/web`).
- Strict TypeScript (`strict: true`, no `any` in domain/API layers).
- Formatting/Linting: use **Biome** at the workspace root (`pnpm lint` / `pnpm format`).
- Keep `packages/shared` 100% platform-agnostic (no `window`, `document`, `fs`, `process`, or Express imports).

## 3. Backend (`apps/api`) Guardrails
- Architecture: clean `routes -> controllers -> services -> db` separation. Put business logic (progression, PR detection, analytics, demo seeding) in `services/`, never inside Express route handlers.
- Express 5: rely on native async error forwarding into a single centralized `errorHandler` middleware; map Zod errors and typed `AppError` subclasses to `{ error: { code, message, details?, requestId } }`. Never expose stack traces or raw SQL errors in production.
- Drizzle & Postgres:
  - Always generate and run SQL migrations via `drizzle-kit generate` + `drizzle-kit migrate` (never rely on `db:push` for production).
  - Use `DATABASE_URL` (pooled) for runtime `pg.Pool` and `DATABASE_URL_UNPOOLED` (fallback to `DATABASE_URL` locally) for `drizzle-kit` migrations and seeding.
  - Parse `NUMERIC` columns explicitly to numbers at the schema/repository boundary (never leak numeric strings into JSON responses or math).
  - Use `pg_advisory_xact_lock` (transaction-scoped, PgBouncer-safe), never session-level advisory locks.
- Auth & Security:
  - Use Argon2id (`memoryCost: 19456, timeCost: 2, parallelism: 1`) and `jose` (pinned `algorithms: ['HS256']`, `issuer`, `audience`).
  - Never use `app.set('trust proxy', true)` (wildcard); use an explicit hop count (`1`) or env-configured proxy trust.
  - Apply `express-rate-limit` on `/api/v1/auth/*` (disabled/relaxed only when `NODE_ENV === 'test'`).

## 4. Frontend (`apps/web`) Guardrails
- State ownership is strict:
  - **TanStack Query** = all API/server state.
  - **Zustand (`persist`)** = active workout draft & rest timer state (`restEndsAtEpochMs`).
  - **URL Search Params** = filters, search queries, analytics date ranges.
  - **React Hook Form + Zod** = forms.
- Mobile gym ergonomics: minimum `44px` tap targets, `type="text" inputmode="decimal"` for weights, `inputmode="numeric"` for reps, `try/catch` around Screen Wake Lock, timestamp-based rest timer (never `setInterval` decrement drift).
- All API calls use relative `/api/v1/...` paths (proxied via Vite `server.proxy` locally and `vercel.json` rewrites in production).

## 5. Verification Gates (Must Run Before Completing a Milestone)
- `pnpm typecheck` — zero TS errors across all workspaces.
- `pnpm lint` — clean lint/format pass.
- `pnpm --filter @kilo/api test` — Vitest unit tests (progression/e1RM/PR logic) + Supertest integration tests against local Docker Postgres.
- `pnpm --filter @kilo/web build` — clean Vite + PWA production bundle.