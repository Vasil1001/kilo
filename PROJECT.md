# Kilo — Product & Technical Specification

Personal mobile-first weightlifting & progressive overload tracker replacing unstructured smartphone Notes logs, built as a standalone Node.js + PostgreSQL API showcase.

## 1. Locked Tech Stack & Monorepo Layout

Managed via `pnpm` workspaces (`apps/*`, `packages/*`):

- **`packages/shared`**: Pure TypeScript types, Zod v4 schemas, enums, and pure domain helpers (guarded Epley e1RM, unit conversions). **Zero** browser, Node, or React Native imports so V2 Expo (`apps/mobile`) can reuse it directly.
- **`apps/api`**: Node.js 22+ LTS, TypeScript, **Express 5** (`express@^5.2`), PostgreSQL 17, **Drizzle ORM** (`pg` + `drizzle-kit`), Zod validation, `@asteasolutions/zod-to-openapi` + Scalar/Swagger served at `GET /docs`, `argon2` (Argon2id), `jose` (HS256 JWTs), `pino` + `pino-http`, `express-rate-limit`, Vitest + Supertest.
- **`apps/web`**: React + Vite + TypeScript PWA (`vite-plugin-pwa`), Tailwind CSS + shadcn/ui, TanStack Query (server state), Zustand with `persist` (active workout offline draft), URL Search Params (filters/chart ranges), React Hook Form + Zod, Recharts.
- **Infra & Hosting**: Local Docker Postgres 17; GitHub Actions CI; deployed on Vercel Hobby (`apps/web`), Neon Free London `aws-eu-west-2` (Postgres), and Fly.io London `lhr` (`apps/api`, or Render Free Frankfurt fallback).

## 2. Scope Boundaries

### MVP (V1 — Must Ship)
- Email/password auth + **1-Click Guest Demo** (`POST /api/v1/auth/demo`) creating an isolated 24-hour demo user pre-seeded with 8 weeks of realistic lifts, PRs, an active weight-bump target, and a plateau cue.
- Pre-seeded exercise library (~40 gym lifts with primary/secondary muscles & UK-friendly increments) + custom user exercises.
- Unlimited workout routines/templates with per-exercise sets, `rep_min`–`rep_max`, progression model, increment, and rest timer seconds.
- Mobile-first Active Workout Logger PWA: routine launch or blank Quick Workout, inline `Last` beside pre-filled `Today's Target`, 1-tap set checkoff, thumb-zone weight/rep steppers (`inputmode="decimal"` / `"numeric"`), non-blocking timestamp-anchored rest timer, Screen Wake Lock (`try/catch` + `visibilitychange`), offline Zustand draft recovery, `is_deload` toggle, and post-workout PR summary.
- Server-computed progressive overload targets, plateau/deload cues, transactional PR detection, exercise progression charts (Recharts), and weekly direct + fractional muscle volume.
- Interactive OpenAPI 3.1 docs at `/docs` + Vitest/Supertest integration tests against real Postgres.

### Explicitly Out of MVP (V2+)
- Native React Native app (`apps/mobile` — backend stays ready via `/api/v1` + Bearer auth).
- Social feeds, followers, leaderboards, AI coaches, wearables, push notifications, CSV import, supersets/drop-sets, plate calculator, bodyweight logs.

## 3. Domain Rules (Owned Strictly by `apps/api`)

### Progressive Overload Engine (`progression.service.ts`)
Evaluated from the last 3 completed **non-deload** sessions per exercise (`is_deload = false`):
- **Basic Double Progression (`DOUBLE`, default)**: Hold working weight until **all prescribed working sets** reach `reps >= rep_max` (and `rir >= 1` when `rir` is logged). Next session: `weight + weight_increment_kg`, reset all sets to `rep_min`. Otherwise hold load and nudge lagging sets by `+1` rep up to `rep_max`.
- **Dynamic Double Progression (`DYNAMIC`, opt-in)**: Evaluate each set index independently; any set reaching `rep_max` (with `rir >= 1` if logged) bumps by `+weight_increment_kg` and resets to `rep_min` independently of other sets.
- **Off-Day & Failure Guardrails**:
  - 1 session decline -> `HOLD` (never drop load on one off-day).
  - Mean working reps `< rep_min` for 2 consecutive sessions after a weight bump -> `STEP_BACK` by `-1 × weight_increment_kg`.
  - 3 consecutive non-deload sessions with no improvement in total working reps or best e1RM at equal/greater load -> attach `PLATEAU_CUE`.
  - Systemic deload cue: `>= 2` active `PLATEAU_CUE` lifts or 5–6 continuous training weeks without a deload -> suggest 1-week Active Volume-Cut Deload (`is_deload = true`, keep ~90–100% load, cut sets by 40–50%).

### Guarded Epley e1RM & Volume Math
- **e1RM** (working sets only, `weight_kg > 0`):
  - `reps === 1` -> `weight_kg` (exact, no naive `+3.33%` artifact).
  - `2 <= reps <= 12` -> `weight_kg * (1 + reps / 30)` rounded to 2 decimal places.
  - `reps > 12` -> `null` (excluded from `E1RM_PR` and e1RM trend charts).
- **Session Volume**: `SUM(weight_kg * reps)` across `set_type = 'working'` sets only.
- **Weekly Muscle Volume** (per ISO week): `directSets` (`+1.0` per working set for `primary_muscle`) and `fractionalSets` (`+1.0` primary + `+0.5` per muscle in `secondary_muscles`).

### Transactional PR Detection (`pr.service.ts`)
Runs inside `db.transaction()` on `POST /api/v1/sessions/:id/complete` with `pg_advisory_xact_lock` keyed on `(user_id, exercise_id)` for non-deload `working` sets:
- **`WEIGHT_PR`**: `weight_kg > prior max weight_kg` (with `reps >= 1`).
- **`REP_PR`**: Prior working set exists at `weight_kg >= current.weight_kg` AND `current.reps > prior max reps at >= current.weight_kg`.
- **`E1RM_PR`**: `reps <= 12` AND `estimated_1rm_kg > prior max estimated_1rm_kg`.
- Deleting or editing historical sessions transactionally recomputes PRs for affected `(user_id, exercise_id)` pairs.

## 4. PostgreSQL Schema (8 Tables)

All weights are stored canonically in kg (`NUMERIC(6,2)`); `lb` is a UI-only conversion.

1. `users`: `id (uuid PK)`, `email (text NOT NULL)`, `password_hash`, `unit_pref ('kg'|'lb')`, `is_demo (bool)`, `demo_expires_at (timestamptz)`, `created_at`. Unique index on `LOWER(email)`; partial index on `demo_expires_at WHERE is_demo = true`.
2. `refresh_tokens`: `id (uuid PK)`, `user_id (FK CASCADE)`, `token_hash (char(64) UNIQUE)`, `family_id (uuid)`, `expires_at`, `revoked_at`, `created_at`. Indexes on `(user_id)` and `(family_id)`.
3. `exercises`: `id (uuid PK)`, `user_id (nullable FK CASCADE)`, `name`, `primary_muscle`, `secondary_muscles (text[])`, `equipment`, `default_increment_kg (numeric(5,2))`, `is_compound (bool)`. Case-insensitive unique name per scope (`user_id` or global).
4. `routines`: `id (uuid PK)`, `user_id (FK CASCADE)`, `name`, `notes`, `archived_at (timestamptz)`, `created_at`, `updated_at`. Index `(user_id, archived_at)`.
5. `routine_exercises`: `id (uuid PK)`, `routine_id (FK CASCADE)`, `exercise_id (FK RESTRICT)`, `sort_order (smallint)`, `target_sets`, `rep_min`, `rep_max`, `progression_model ('DOUBLE'|'DYNAMIC')`, `weight_increment_kg (numeric(5,2))`, `rest_seconds`. Index `(routine_id, sort_order)`; check `rep_min <= rep_max`.
6. `workout_sessions`: `id (uuid PK)`, `user_id (FK CASCADE)`, `routine_id (nullable FK SET NULL)`, `name`, `started_at`, `completed_at (nullable)`, `is_deload (bool)`, `notes`. Index `(user_id, completed_at DESC)`.
7. `workout_sets`: `id (uuid PK)`, `session_id (FK CASCADE)`, `user_id (FK CASCADE)`, `exercise_id (FK RESTRICT)`, `set_number`, `set_type ('warmup'|'working')`, `weight_kg (numeric(6,2))`, `reps (smallint)`, `rir (smallint nullable)`, `estimated_1rm_kg (numeric(6,2) nullable)`, `completed_at`. Hot-path partial index: `(user_id, exercise_id, completed_at DESC) WHERE set_type = 'working'`.
8. `personal_records`: `id (uuid PK)`, `user_id (FK CASCADE)`, `exercise_id (FK CASCADE)`, `workout_set_id (FK CASCADE)`, `record_type ('WEIGHT_PR'|'REP_PR'|'E1RM_PR')`, `weight_kg`, `reps`, `value (numeric(8,2))`, `achieved_at`. Unique `(workout_set_id, record_type)`; index `(user_id, exercise_id, record_type, achieved_at DESC)`.

## 5. REST API Surface (`/api/v1`) & Auth Contract

Uniform envelopes: `{ data, meta? }` and `{ error: { code, message, details?, requestId } }`.

- **System**: `GET /api/v1/health` (DB `SELECT 1`), `GET /docs` (OpenAPI 3.1).
- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/demo` (provisions `demo_<uuid>@demo.kilo.local` and opportunistically deletes expired demo users), `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me` (unit preference).
- **Exercises**: `GET /exercises?search=&muscle=&equipment=`, `POST /exercises`, `GET /exercises/:id/history`.
- **Routines**: `GET /routines`, `POST /routines`, `GET /routines/:id` (enriched with `lastSession` + `nextTarget`), `PUT /routines/:id`, `DELETE /routines/:id` (soft-archive).
- **Sessions**: `POST /sessions`, `GET /sessions`, `GET /sessions/:id`, `PUT /sessions/:id/sets` (idempotent batch upsert for offline draft sync), `POST /sessions/:id/complete` (computes e1RM + transactional PRs), `DELETE /sessions/:id` (recomputes PRs).
- **Analytics**: `GET /analytics/exercises/:id?range=30d|90d|1y|all`, `GET /analytics/muscle-volume?weeks=4`, `GET /analytics/summary`.

### Auth Security Rules
- **Passwords**: Argon2id tuned for 512 MB containers (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`).
- **Tokens**: `jose` HS256 access token (15m) + opaque 30-day refresh token stored as SHA-256 hash with `family_id`. Replaying a revoked refresh token immediately revokes the entire `family_id` and returns `401`.
- **Dual-Client Delivery**: Web traffic proxies through Vercel `/api/*` rewrite so cookies stay first-party `HttpOnly; Secure; SameSite=Lax` (avoiding iOS Safari ITP drops). Sending `X-Client-Type: mobile` returns `{ accessToken, refreshToken }` JSON for V2 React Native (`Authorization: Bearer`).
- **PWA Caching**: `vite-plugin-pwa` MUST set `navigateFallbackDenylist: [/^\/api/, /^\/docs/]` and `NetworkOnly` for `/api/*`.