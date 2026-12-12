# TASKS.md — Kilo Build Tracker

Update checkboxes (`[ ]` -> `[x]`) ONLY after verifying the milestone's **Verification Gate** passes.

---

## Milestone 1: Monorepo Foundation & Complete Backend API (Bulk Build)
*Goal: Fully working, tested, OpenAPI-documented Node.js + Postgres API running locally against Docker.*

- [ ] **1.1 Workspace & Tooling**: Root `package.json` scripts (`dev`, `build`, `typecheck`, `lint`, `test`), `pnpm-workspace.yaml`, `tsconfig.base.json`, Biome config, `.gitignore`, `.env.example`.
- [ ] **1.2 `packages/shared`**: Enums (`MuscleGroup`, `Equipment`, `ProgressionModel`, `SetType`, `PrType`), Zod v4 schemas for auth/exercises/routines/sessions/analytics, guarded Epley helper, `kg`/`lb` conversion helpers.
- [ ] **1.3 Database & Migrations (`apps/api/src/db`)**: All 8 Drizzle tables + constraints + hot-path partial index, `drizzle.config.ts`, initial SQL migration, and idempotent `seed.ts` (~40 real gym exercises).
- [ ] **1.4 Express 5 Core**: `pino` + `pino-http` with `requestId`, centralized `AppError` + Zod error handler, CORS/helmet/rate-limiting, `GET /api/v1/health` (`SELECT 1`), OpenAPI 3.1 auto-generation served at `GET /docs`.
- [ ] **1.5 Auth & 1-Click Guest Demo**: `/auth/register`, `/auth/login`, `/auth/refresh` (with family-wide reuse revocation), `/auth/logout`, `/auth/me`, `PATCH /auth/me`, and `/auth/demo` (8-week realistic workout seeder + expired demo cleanup). Dual cookie/Bearer support.
- [ ] **1.6 Core Domain Services**:
  - `progression.service.ts` (`DOUBLE` + `DYNAMIC`, `rir >= 1` gate, 1-session `HOLD`, 2-session `STEP_BACK`, 3-session `PLATEAU_CUE`, deload cues).
  - `pr.service.ts` (transactional `WEIGHT_PR`, `REP_PR`, `E1RM_PR` with `pg_advisory_xact_lock` + historical recomputation helper).
  - `analytics.service.ts` (exercise trend series, weekly direct + fractional `0.5` muscle sets, summary dashboard).
- [ ] **1.7 REST Endpoints**: Full `/exercises`, `/routines` (enriched with `lastSession` + `nextTarget`), `/sessions` (including idempotent `PUT /:id/sets` and transactional `POST /:id/complete`), and `/analytics` routes.
- [ ] **1.8 Automated Tests**:
  - Vitest unit tests covering Double/Dynamic progression, plateau/step-back edge cases, `r = 1` and `r = 15` Epley bounds, and fractional muscle math.
  - Supertest integration tests (against local Docker Postgres) covering auth rotation/reuse revocation, guest demo seeding, full workout completion + PR awards, and retroactive session deletion PR recomputation.

**Milestone 1 Verification Gate:**
- [ ] `docker compose up -d` healthy and `pnpm --filter @kilo/api db:migrate && pnpm --filter @kilo/api db:seed` succeeds idempotently.
- [ ] `pnpm typecheck && pnpm lint` pass with 0 errors.
- [ ] `pnpm --filter @kilo/api test` passes 100%.
- [ ] `GET http://localhost:4000/api/v1/health` returns `200` and `/docs` renders OpenAPI spec.

---

## Milestone 2: Mobile-First PWA MVP (`apps/web`) (Bulk Build)
*Goal: Replace phone Notes on localhost—log a real workout, see targets, PR badges, and charts.*

- [ ] **2.1 App Shell & PWA**: Vite + React + TS, Tailwind CSS + shadcn/ui, `vite-plugin-pwa` (manifest named `Kilo`, icons, `navigateFallbackDenylist: [/^\/api/, /^\/docs/]`, `NetworkOnly` for `/api/*`), Vite `/api` proxy, `vercel.json` rewrite config.
- [ ] **2.2 Auth & 5-Second Demo UX**: Clean Login / Register screen with prominent **"Try Live Demo (No Sign-Up)"** button, silent cookie refresh interceptor, demo banner with expiry notice, `kg`/`lb` toggle in Settings.
- [ ] **2.3 Exercises & Routines**: Searchable/filterable Exercise Library (URL params) + create custom exercise; Routine list & Routine Builder (add/reorder exercises, set rep range, progression model, increment, rest timer).
- [ ] **2.4 Active Workout Logger**: Launch from routine or blank Quick Workout; exercise cards showing `Last` beside pre-filled `Today's Target` + progression/plateau cue badge; 1-tap checkoff; sticky thumb-zone weight/rep stepper bar; non-blocking timestamp-anchored rest timer; Screen Wake Lock toggle; Zustand `persist` offline draft recovery; `is_deload` toggle; inline exercise history bottom sheet; post-workout PR celebration modal.
- [ ] **2.5 History & Analytics**: Workout history feed (view/delete session), Exercise detail screen with Recharts progression chart (e1RM, top load, session tonnage + URL-synced range `30d|90d|1y|all`), and Weekly Muscle Volume chart (Direct vs. Fractional sets).

**Milestone 2 Verification Gate:**
- [ ] `pnpm typecheck && pnpm lint` pass across all 3 packages.
- [ ] `pnpm --filter @kilo/web build` succeeds and generates PWA manifest + service worker.
- [ ] Manual flow works end-to-end against local API: click Guest Demo -> open Upper A -> complete a set -> finish workout -> see PR badge & updated chart -> refresh page mid-workout to verify Zustand draft recovery.

---

## Milestone 3: CI/CD & Production Launch (London Stack)
*Goal: Live HTTPS URL usable on your phone in the gym and clickable on your CV.*

- [ ] **3.1 GitHub Actions CI**: `.github/workflows/ci.yml` running Postgres 17 service container, migrations, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` on every push/PR.
- [ ] **3.2 Neon Postgres (London `aws-eu-west-2`)**: Provision DB, run `drizzle-kit migrate` + `seed` against `DATABASE_URL_UNPOOLED`.
- [ ] **3.3 API Deploy (`apps/api`)**: Add production `Dockerfile` (multi-stage pnpm prune), deploy to Fly.io (`lhr`) or Render (Frankfurt), verify `/api/v1/health` and `/docs`.
- [ ] **3.4 Web Deploy (`apps/web`)**: Update `apps/web/vercel.json` destination URL, deploy to Vercel Hobby.
- [ ] **3.5 Real Phone Smoke Test**: Open on iPhone Safari / Android Chrome, "Add to Home Screen", verify login cookie persists across app restarts, test Wake Lock and rest timer.

---

## Milestone 4+: Focused Feature PRs (Post-MVP Polish & V2)
*Switch to 1 focused branch + PR per item.*

- [ ] `docs/readme-architecture`: Portfolio-grade `README.md` with architecture diagram, live demo link, API `/docs` link, screenshots, and progression engine explanation.
- [ ] `feat/mid-workout-swap`: Quick exercise swap during an active session when gym equipment is taken.
- [ ] `feat/deload-wizard`: One-tap "Start Deload Week" helper that pre-cuts sets by 40–50%.
- [ ] `feat/v2-expo-mobile`: Add `apps/mobile` (Expo React Native + `expo-secure-store`) consuming `/api/v1` with `X-Client-Type: mobile` and `@kilo/shared`.