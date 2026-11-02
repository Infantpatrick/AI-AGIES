# AGEIS Project — Overall Status, Architecture & Handoff Guide

> **Target Audience:** AI Coding Assistants / Engineers resuming development on AGEIS.  
> **Repository:** AGEIS (V1)  
> **Last Updated:** October 27, 2026

---

## 1. Project Overview & Architecture

**AGEIS** (*AI-Guided Executive Intelligence System*) is an intelligent productivity platform combining task management, conversational AI with context streaming, document intelligence (RAG), and user-controlled long-term memory.

### Tech Stack
* **Backend:** Python 3.11+ / FastAPI, SQLAlchemy 2.0 (Async), Alembic, Pydantic v2, Structlog, SlowAPI (rate-limiting).
* **Databases:** SQLite (local dev & testing) / PostgreSQL with pgvector (production ready).
* **Authentication:** HttpOnly, Secure, SameSite=Lax cookie-based authentication with short-lived JWT access tokens (15m) and rotating SHA-256 hashed refresh tokens (30d); Argon2id password hashing.
* **Frontend:** Next.js 15 (App Router, React 19), TypeScript (strict mode), Tailwind CSS 4, Custom glassmorphic dark theme.
* **DevOps & Tooling:** Docker & Docker Compose, GitHub Actions CI (`ruff`, `mypy`, `eslint`, `prettier`, `pytest`, `npm build`).

---

## 2. Directory Structure Map

```text
AGEIS (V1)/
├── .github/workflows/ci.yml       # Full CI pipeline (lint, type-check, tests, build)
├── backend/
│   ├── alembic/                    # Database migrations
│   │   └── versions/               # 001_add_users_and_refresh_tokens.py
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth.py             # Auth endpoints (register, login, logout, refresh, me, etc.)
│   │   │   ├── deps.py             # FastAPI dependencies (get_current_user, CurrentUser)
│   │   │   ├── health.py           # /healthz and /readyz probes
│   │   │   └── schemas/auth.py     # Pydantic v2 request/response schemas
│   │   ├── models/
│   │   │   ├── base.py             # Base, TimestampMixin, UUIDPrimaryKeyMixin
│   │   │   └── user.py             # User and RefreshToken SQLAlchemy models
│   │   ├── repositories/
│   │   │   └── auth.py             # UserRepository, RefreshTokenRepository
│   │   ├── services/
│   │   │   ├── auth/security.py    # Argon2id hasher, JWT encoder/decoder, token generators
│   │   │   ├── embedder/           # MockEmbedder & Embedder interface
│   │   │   └── llm/                # MockLLMProvider & LLMProvider interface
│   │   ├── config.py               # Settings (Pydantic Settings with fail-fast validation)
│   │   ├── database.py             # Async engine & session lifecycle
│   │   ├── logging_config.py       # Structlog JSON logging
│   │   ├── main.py                 # FastAPI application factory & lifespan
│   │   └── middleware.py           # Request ID injection & request logging
│   ├── tests/
│   │   ├── conftest.py             # Async test client & database fixtures
│   │   ├── test_auth.py            # Integration tests for auth routes
│   │   ├── test_health.py          # Liveness & readiness tests
│   │   ├── test_providers.py       # Mock LLM & Embedder tests
│   │   └── test_security.py        # 18 passing unit tests for hashing/JWT
│   ├── Dockerfile
│   ├── pyproject.toml
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── dashboard/page.tsx  # Protected dashboard shell
│   │   │   ├── login/page.tsx      # Sign-in UI with error feedback
│   │   │   ├── register/page.tsx   # Sign-up UI with real-time password rules
│   │   │   ├── globals.css         # Tailwind theme & design tokens
│   │   │   ├── layout.tsx          # Root layout with AuthProvider & Geist font
│   │   │   └── page.tsx            # Landing page with live backend health indicator
│   │   ├── components/
│   │   │   └── protected-route.tsx # Auth protection wrapper with loading state
│   │   ├── contexts/
│   │   │   └── auth-context.tsx    # Auth state, login, register, logout, silent refresh
│   │   └── lib/
│   │       └── api-client.ts       # Typed fetch client for health & auth endpoints
│   ├── Dockerfile
│   ├── package.json
│   └── tsconfig.json
├── docs/
│   └── SPEC.md                     # Complete project specifications (Phases 1-10)
└── docker-compose.yml
```

---

## 3. Work Completed

### Phase 1: Foundation (100% Complete)
- [x] Monorepo scaffold with Python backend and Next.js frontend.
- [x] Application factory in `app/main.py` with lifespan event management.
- [x] Async SQLAlchemy 2.0 database engine setup supporting SQLite and PostgreSQL.
- [x] Health check endpoints: `/healthz` (liveness) and `/readyz` (database connectivity probe).
- [x] Structured JSON logging with `structlog` and custom `RequestIDMiddleware` for request tracing (`X-Request-ID`).
- [x] Abstract provider interfaces (`LLMProvider`, `Embedder`) with deterministic mock implementations.
- [x] Next.js 15 App Router shell with responsive Tailwind CSS glassmorphic UI.
- [x] Type-safe client library `frontend/src/lib/api-client.ts`.
- [x] Dockerfile (backend & frontend) and full-stack `docker-compose.yml`.
- [x] GitHub Actions CI workflow covering ruff, mypy, eslint, prettier, and tests.

### Phase 2: Login & Authentication (Backend & Frontend Code Written ~90%)
- [x] **Database Models:** `User` and `RefreshToken` SQLAlchemy models with UUIDs and timestamp mixins (`app/models/user.py`).
- [x] **Password Security:** OWASP-compliant Argon2id password hashing, verification, parameter rehash detection, and strength validation rules (`app/services/auth/security.py`).
- [x] **Token Management:**
  - JWT access tokens (15-min lifespan, HS256).
  - Opaque cryptographically random refresh tokens stored as SHA-256 hashes (30-day lifespan).
  - Cookie delivery: `HttpOnly`, `SameSite=lax`, `Secure` (in prod).
- [x] **Repository Layer:** `UserRepository` and `RefreshTokenRepository` with token rotation and user deactivation logic (`app/repositories/auth.py`).
- [x] **Auth Dependency:** `get_current_user` FastAPI dependency validating cookie access token (`app/api/deps.py`).
- [x] **API Endpoints:**
  - `POST /auth/register` (creates user, sets auth cookies immediately).
  - `POST /auth/login` (verifies credentials, sets auth cookies, constant-time dummy hash on missing user to prevent timing attacks).
  - `POST /auth/logout` (revokes refresh token, deletes cookies).
  - `POST /auth/refresh` (rotates refresh token, issues new access token).
  - `GET /auth/me` (returns current user profile).
  - `POST /auth/change-password` (updates hash, revokes all active refresh tokens).
  - `DELETE /auth/account` (permanent account deletion).
- [x] **Frontend Authentication Layer:**
  - `AuthProvider` context managing user state and background silent refresh (every 13 minutes).
  - `src/app/login/page.tsx` with error handling and redirect to dashboard.
  - `src/app/register/page.tsx` with dynamic visual checklist for password strength rules.
  - `src/components/protected-route.tsx` guarding authenticated pages.
  - `src/app/dashboard/page.tsx` initial dashboard shell.
- [x] **Unit Testing:** 18 passing unit tests for password hashing, password strength rules, JWT tokens, and refresh tokens (`tests/test_security.py`).
- [x] **Migration Script:** Initial migration `001_add_users_and_refresh_tokens.py` created under `alembic/versions/`.

---

## 4. Immediate Pending Work (Finishing Phase 2)

1. **Verify Alembic Migration Execution:**
   - Execute `alembic upgrade head` in local environment with async driver to confirm tables create cleanly on a clean database.
2. **Resolve Async Pytest Event Loop Hang in Tests:**
   - When executing `pytest tests/test_auth.py` on Windows with `aiosqlite` and `httpx.ASGITransport`, tests can hang on the event loop during fixture teardown/creation or password hashing threadpool.
   - *Fix:* Configure `pytest-asyncio` loop scope explicitly in `tests/conftest.py` using `asyncio_default_fixture_loop_scope = "function"` or use `anyio` fixture backend.
3. **End-to-End Verification:**
   - Run backend server (`uvicorn app.main:create_app --factory --reload`).
   - Run frontend (`npm run dev`).
   - Test register $\rightarrow$ login $\rightarrow$ access `/auth/me` $\rightarrow$ token refresh $\rightarrow$ logout flow via browser or curl.

---

## 5. Pending Work by Roadmap Phase

Refer to `docs/SPEC.md` for full requirements of each phase.

### Phase 3: Task and Deadline Manager
- [ ] **Data Model:** `tasks` table with columns: `id`, `user_id`, `title`, `description`, `status` (todo, in_progress, completed, cancelled), `priority` (low, medium, high, urgent), `due_at` (UTC timestamp), `subtasks` (JSON/list), `estimate_minutes`, `recurrence_rule`, timestamps.
- [ ] **Alembic Migration:** Add tasks table and indexes on `(user_id, status)`, `(user_id, due_at)`.
- [ ] **Task Repository & Service:** CRUD operations with filtering (today, upcoming, overdue, priority, status), sorting, and search. Bulk completion.
- [ ] **Timezone Handling:** UTC storage with user-timezone query conversion.
- [ ] **NL Quick-Add:** Natural language task parser (fallback rule-based parser + LLM parser).
- [ ] **Goal-to-Action Planner:** Goal + deadline $\rightarrow$ editable subtask breakdown. Overdue work replanner.
- [ ] **Task UI:** Task list, filters/views (Today, Upcoming, Overdue, Board), task creation modal/quick-add, edit dialog.
- [ ] **Authorization Tests:** Strict tenant isolation tests (user A cannot read or modify user B's tasks).

### Phase 4: AI Chat
- [ ] **Multi-Provider LLM Adapters:**
  - Implement real adapters in `app/services/llm/`: `GroqProvider`, `GeminiProvider`, `OllamaProvider` (selected via `LLM_PROVIDER` env variable).
- [ ] **Chat Persistence:** `conversations` and `messages` models and migration.
- [ ] **Streaming Endpoint:** `POST /chat/stream` using Server-Sent Events (SSE) via Starlette/FastAPI `EventSourceResponse` or streaming generator.
- [ ] **Context Builder:** Context window assembly with token budgets (system prompt, last $N$ messages, pending/urgent tasks context).
- [ ] **Frontend Chat Interface:** Sidebar with conversation list, message thread with streaming response rendering, copy message, stop generation, retry on error.

### Phase 5: Notes and Documents (RAG)
- [ ] **Data Models:** `notes`, `documents`, `chunks` tables.
- [ ] **Vector Store Interface:** Abstract vector store with pgvector adapter and local SQLite cosine similarity fallback.
- [ ] **Ingestion Pipeline:** File upload validation (PDF, DOCX, TXT, MD), text extraction (`pypdf`, `python-docx`), chunking with page/section metadata, batch embedding.
- [ ] **Document Summarization & Chat:** Map-reduce summaries for long documents; "Ask this document" RAG pipeline with cited source chunks.
- [ ] **Prompt Injection Defense:** Strict separation of document content as untrusted input.

### Phase 6: User-Controlled Memory
- [ ] **Data Models:** `memories`, `user_settings`, `activity_log`.
- [ ] **Memory Management:** Memory viewer grouped by categories; add, edit, delete, archive, wipe all, export to JSON.
- [ ] **Safety & Human-in-the-Loop:** AI can only *propose* memories; proposal inbox for user approval/rejection. Sensitive data filter (regex/PII filters for credit cards, passwords, SSN).
- [ ] **Memory Disclosure:** Visual indicator in chat when stored memory was injected into context.

### Phase 7: Executive Dashboard, Planner & Confirmed Actions
- [ ] **Dashboard API:** Overview metrics (today's tasks, overdue counts, 7-day outlook, completion streaks). p95 response time $< 300\text{ ms}$.
- [ ] **Today's Plan Generator:** Daily plan recommendation with one-line rationale per item.
- [ ] **Tool Calling with Confirmations:**
  - Tool schemas: `create_task`, `update_task`, `create_note`, `propose_memory`.
  - Confirmation cards in chat (Confirm / Edit / Dismiss) — no destructive or write actions execute without explicit confirmation.
  - Audit logging of all confirmed actions into `activity_log`.
- [ ] **Privacy & Account Dashboard:** Full data export (ZIP/JSON), active sessions list with revoke capability.

### Phase 8: Hardening, Evaluation & Accessibility
- [ ] Security headers (CSP, HSTS, X-Content-Type-Options), strict CORS settings.
- [ ] Dependency audits (`pip-audit`, `npm audit`).
- [ ] Test coverage $\ge 80\%$ on services and repositories.
- [ ] Eval harness: Task extraction accuracy, summary faithfulness, retrieval hit-rate@5, prompt injection refusal tests (`docs/EVAL_REPORT.md`).
- [ ] Accessibility: WCAG AA contrast compliance, keyboard navigability, Lighthouse accessibility score $\ge 90$.

### Phase 9: Deployment & Release
- [ ] Free-tier cloud setup (Render / Fly.io for backend, Supabase / Neon for PostgreSQL + pgvector, Vercel for frontend).
- [ ] Seed script (`scripts/seed_demo.py`) and smoke test script (`scripts/smoke.sh`).
- [ ] Documentation finalization: `README.md`, `ARCHITECTURE.md`, `API.md`, `RUNBOOK.md`.

### Phase 10: Integrations & Voice (Post-MVP)
- [ ] Google Calendar OAuth 2.0 integration (read events, proposed event creation cards).
- [ ] Web Speech API push-to-talk voice input and speech synthesis read-aloud.

---

## 6. Known Technical Gotchas & Tips for Next AI

1. **PowerShell on Windows:** Do not use `&&` chaining in standard Windows PowerShell commands. Use separate commands or `;`.
2. **Pytest Asyncio on Windows:**
   - Use `asyncio_mode = "auto"` in `pyproject.toml`.
   - When using `httpx.AsyncClient` with `ASGITransport(app=app)`, ensure the lifespan enters and exits cleanly in fixtures.
   - Argon2 hashing is CPU-bound; in test environments, avoid running hundreds of hashes in the same event loop without thread executor wrapping if timeouts occur.
3. **Pydantic v2 `EmailStr`:** Requires `email-validator` installed (`pip install email-validator`).
4. **Environment Variables:** FastAPI will fail fast on startup if `SECRET_KEY` is not provided in `.env` or system environment.

---

## 7. Recommended Next Prompt for Another AI

To continue directly from this point with another agent, use the following prompt:

```text
Please read 'PROJECT_STATUS_AND_HANDOFF.md' and 'docs/SPEC.md'. 
We are currently wrapping up Phase 2 (Login & Auth) and preparing for Phase 3 (Tasks and Deadlines).
Please:
1. Verify the Alembic migration (001_add_users_and_refresh_tokens.py) applies cleanly.
2. Ensure the pytest test suite in backend/tests/ runs cleanly without hanging.
3. Begin implementing Phase 3: Task and Deadline Manager (models, migrations, CRUD endpoints, and frontend components).
```

