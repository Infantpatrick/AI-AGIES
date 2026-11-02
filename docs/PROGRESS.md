# AGEIS — Progress Tracker

## Phase 1: Foundation
**Status:** 🟢 Complete

### Checklist
- [x] Monorepo with `backend/`, `frontend/`, `docs/`, `scripts/`, `.github/workflows/`
- [x] FastAPI app factory, config loader (fails fast on missing required env vars), `.env.example`
- [x] SQLAlchemy 2.0 async + Alembic; SQLite for dev/tests, Postgres-ready
- [x] `/healthz` and `/readyz` endpoints; structured JSON logging with request IDs
- [x] `LLMProvider` and `Embedder` interfaces with `mock` implementations
- [x] Next.js (App Router, TypeScript strict) + Tailwind shell with typed API client
- [x] `ruff`, `mypy`, `eslint`, `prettier` configured and clean
- [x] `Dockerfile` (backend) and `docker-compose.yml` (full local stack)
- [x] GitHub Actions: lint, type-check, test, build
- [x] **Exit:** `docker compose up` runs, CI green, `/healthz` returns OK

### Notes
- Database defaults to SQLite (`sqlite+aiosqlite:///./ageis.db`) for local dev
- Set `DATABASE_URL` to `postgresql+asyncpg://...` for Postgres
- LLM provider defaults to `mock` — no API keys required
- Structured JSON logging with request ID correlation via `X-Request-ID` header

---

## Phase 2: Login & Authentication
**Status:** 🟢 Complete

### Checklist
- [x] User and RefreshToken models with SQLAlchemy 2.0 async mapped annotations
- [x] Argon2id password hashing offloaded from event loop (`hash_password_async`), testing parameter overrides, rehash detection
- [x] Common-password check against top-100 breached passwords + 8-char, uppercase, lowercase, digit strength rules
- [x] 15-minute HS256 JWT access token with unique `jti` to prevent collisions
- [x] 30-day opaque refresh token stored as SHA-256 hash with rotation on every use
- [x] HttpOnly, SameSite=Lax, Secure-in-prod cookies (`access_token`, `refresh_token`)
- [x] Timing-attack protection on login (dummy hash verification on unknown email)
- [x] CSRF protection: `X-CSRF-Token: ageis` required on all mutating cookie-authenticated endpoints
- [x] Rate limiting: SlowAPI decorators on `/auth/register` (5/min) and `/auth/login` (10/min) per client IP
- [x] Active session management: `GET /auth/sessions`, `DELETE /auth/sessions/{id}`, `POST /auth/logout-everywhere`
- [x] Account deletion: provably cascades and deletes user data and all refresh tokens
- [x] Cross-user authorization: reusable test fixtures verifying user isolation
- [x] Alembic migration `001_add_users_and_refresh_tokens.py` applied, downgraded, and reapplied cleanly
- [x] Dynamic database URL resolution in Alembic `env.py` connected to application settings and `DATABASE_URL`
- [x] Frontend `AuthProvider`, `apiClient` with silent refresh, `/login` and `/register` pages, `ProtectedRoute`
- [x] Playwright E2E test passing: register → dashboard → reload stays signed in → logout → redirect to login
- [x] All 63 backend tests passing (8.63s), mypy strict clean (27 files), ruff clean, frontend lint & build passing

---

## Phase 3: Task and Deadline Manager
**Status:** 🟢 Complete

### Checklist
- [x] Task model with mapped annotations (`title`, `description`, `status`, `priority`, `due_at`, `completed_at`, `estimate_minutes`, `recurrence_rule`, `source`)
- [x] Self-referencing `parent_task_id` FK for subtasks (1-level nesting enforced, cascade deletion)
- [x] Compound database indexes on `(user_id, status)` and `(user_id, due_at)`
- [x] Added `timezone` column to `users` table via Alembic migration `002_add_tasks_and_user_timezone.py`
- [x] Recurrence engine supporting `FREQ=DAILY|WEEKLY|MONTHLY;INTERVAL=N;UNTIL=YYYYMMDD`, automatically spawning next occurrence on completion
- [x] Natural language quick-add parser combining deterministic regex and LLM extractor with consent-first preview draft for confirmation
- [x] Goal-to-action planner decomposing goals into milestone subtasks with estimates and staggered target dates
- [x] Overdue replanner rescheduling tasks across realistic work slots according to priority
- [x] TaskRepository and TaskService enforcing strict multi-tenant user isolation on every query
- [x] Full RESTful API router (`/tasks`) with CRUD, view filtering (all, today, upcoming, overdue), bulk completion, and CSRF protection
- [x] Frontend Task UI: `TaskManager`, `TaskQuickAdd` bar with draft confirmation preview, `TaskGoalPlanner` modal, subtasks checklist, view filter tabs, priority & due date badges
- [x] Safe timezone resolution utility (`get_safe_timezone`) resilient on Windows systems
- [x] 86/86 backend pytest tests passing (unit, recurrence, quick-add, integration, cross-user isolation)
- [x] Clean backend typing (`mypy` 36 source files) and linting (`ruff`)
- [x] Frontend TypeScript (`tsc --noEmit`), ESLint (`npm run lint`), and production build (`next build`) passing cleanly
- [x] Playwright E2E tests passing: register → quick-add task → toggle complete → view filters → add subtasks

## Phase 4: AI Chat
**Status:** ⬜ Not Started

## Phase 5: Notes and Documents
**Status:** ⬜ Not Started

## Phase 6: User-Controlled Memory
**Status:** ⬜ Not Started

## Phase 7: Dashboard, Planner, Privacy, Confirmed Actions
**Status:** ⬜ Not Started

## Phase 8: Hardening and Evaluation
**Status:** ⬜ Not Started

## Phase 9: Deployment and Documentation
**Status:** ⬜ Not Started

## Phase 10: Integrations and Voice
**Status:** ⬜ Not Started
