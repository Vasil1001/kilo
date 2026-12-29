# AGENTS.md — Kilo Engineering & Verification Rules

## Product North Star
- **Kilo is an Apple Notes replacement for weightlifting** (web PWA + future Expo mobile): as fast as opening a note between sets (`Last vs Today`, 1-tap joint feel, progression cue, clean strength charts) with **zero gym-app bloat**.
- **Anti-bloat rule**: Never add social feeds, anatomical/3D muscle maps, video libraries, or multi-step workout wizards unless explicitly requested. Every screen must answer: *"Can I log a set with one thumb in under 5 seconds?"*

## Concrete Codebase Map (`pnpm` Workspaces)
- `packages/shared` (`@kilo/shared`): Platform-agnostic Zod v4 schemas, enums, guarded Epley e1RM & `kg`/`lb` math (no `window`, `document`, `fs`, `process`, or Express imports).
- `apps/api` (`@kilo/api`): Express 5 (`routes -> controllers -> services -> db`), Drizzle ORM + Postgres 17, Argon2id (`memoryCost: 19456, timeCost: 2, parallelism: 1`), `jose` (`HS256`, pinned `issuer`/`audience`), OpenAPI 3.1 at `/docs`, Vitest + Supertest.
- `apps/web` (`@kilo/web`): React 19 + Vite 6 + Tailwind v4 + `vite-plugin-pwa`, TanStack Query (`hooks/queries/*`), Zustand `persist` (`stores/workout-draft.store.ts`), Recharts, React Hook Form + Zod.
- `docs/gram-current-design.md`: Visual craft reference. `DESIGN_LANGUAGE.md` (once frozen): canonical UI tokens & patterns.

## Execution Mode & Size Limits
- Work autonomously end-to-end once a plan is approved; never pause mid-feature unless blocked by a missing secret or broken environment tool.
- **Keep PRs focused and sequential**: Group related changes cleanly; never mix unrelated visual restyles into backend/domain PRs.
- **Strict component size limit**: Keep interactive UI components **≤ 200–250 lines** (hard ceiling: `280` lines). Extract sub-components, sheets, and hooks *before* a file bloats. Pure static data/icon modules are exempt.
- **Never run `git commit` or `git push` automatically** — present logical commit batches / stacked PR commands instead.

## Architecture & Security Invariants
- **Pure domain logic first**: Put progression rules, e1RM/volume/plate math, and date helpers in pure, unit-tested TypeScript modules — never bury business logic in Express route handlers or React JSX.
- **Backend (`apps/api`)**:
  - Rely on Express 5 native async forwarding into centralized `errorHandler` (`{ error: { code, message, details?, requestId } }`; no stack traces or raw SQL errors in prod).
  - Always generate & run Drizzle SQL migrations (`drizzle-kit generate` + `migrate`); use `DATABASE_URL` (pooled) for runtime and `DATABASE_URL_UNPOOLED` for migrations/seeding.
  - Parse `NUMERIC` columns to JS `number` at the schema boundary; use transaction-scoped `pg_advisory_xact_lock` (PgBouncer-safe).
  - Scope every protected query/mutation to authenticated `userId` (return `404` on cross-user IDOR); never trust client `userId`; never use `trust proxy: true` wildcard; keep `express-rate-limit` on `/api/v1/auth/*`.
- **Frontend (`apps/web`)**:
  - Strict state ownership: **TanStack Query** = server state; **Zustand `persist`** = active workout draft & `restEndsAtEpochMs`; **URL Search Params** = filters/ranges; **RHF + Zod** = forms.
  - Gym ergonomics: `min-h-11` (`44px`) tap targets, `type="text" inputMode="decimal"` for weights, `inputMode="numeric"` for reps, `try/catch` around Wake Lock, timestamp-anchored rest timer, relative `/api/v1/...` API paths.
  - Design consistency: Follow `DESIGN_LANGUAGE.md` once established.
- **Local notes**: Keep `tasks/` excluded via `.git/info/exclude`; never force-add personal notes.

## Verification Commands & Mandatory Pre-Finish Diff Audit
Run before finishing any task or branch:
```bash
pnpm typecheck && pnpm lint && pnpm --filter @kilo/api test && pnpm --filter @kilo/web build
```
Before reporting done, run `git diff --stat` and audit your diff against:
1. **File size**: Any interactive component over ~250 lines? Split it now.
2. **Logic placement**: Is progression/chart/plate/date math in pure unit-tested modules (not inline JSX)?
3. **Security & ownership**: All routes/queries scoped to `userId`, Zod-validated, safe errors, no leaked secrets?
4. **Resilience & rollback**: Failed mutations surface clear UI feedback or roll back cleanly?
5. **Hygiene**: Zero `any` in domain/API, zero unused imports, zero `console.log`, zero sub-44px controls.
6. **UX speed**: Does logging a set still feel as fast and calm as Apple Notes?

End every feature/PR with a 2–4 bullet **Self-Review Summary** (checks run, largest touched component line count, trade-offs/risks).

## Planning, Roadmap & PR Hygiene
- **What's next**: `tasks/roadmap.md` is the source of truth; summarize top priorities in 3–5 lines when asked.
- **Planning**: Use `/plan` for multi-file features, migrations, or API/UI contract changes.
- **PR descriptions**: 1-line `## Summary`, 3–4 bullets `### Product & UI`, 2–3 bullets `### Engineering & Testing`.
- Keep this file **under 100 lines**; prune stale rules as the repo evolves.
