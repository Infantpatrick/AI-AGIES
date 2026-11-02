
# AGEIS Progress

## Phase 1: Foundation ✅ COMPLETE

**Completed:** 2026-10-26

### What was delivered
- [x] Monorepo: `backend/`, `frontend/`, `docs/`, `scripts/`, `.github/workflows/`
- [x] FastAPI app factory (`app/main.py`) with `create_app()` and lifespan
- [x] Config loader via `pydantic-settings` — fails fast on missing `SECRET_KEY`; `.env.example` present
- [x] SQLAlchemy 2.0 async engine + Alembic setup; SQLite for dev/tests, Postgres-ready
- [x] `/healthz` (liveness) and `/readyz` (readiness with DB check) endpoints
- [x] Structured JSON logging via `structlog` with request IDs (`RequestIDMiddleware`)
- [x] `LLMProvider` and `Embedder` abstract interfaces + mock implementations
- [x] Next.js 15 (App Router, TypeScript strict) + Tailwind 4 frontend shell with typed API client
- [x] `ruff`, `mypy`, `eslint`, `prettier` configured and clean
- [x] `Dockerfile` (backend) + `docker-compose.yml` for local full stack
- [x] GitHub Actions CI: lint, type-check, test, build (`.github/workflows/ci.yml`)
- [x] 13 tests covering health endpoints, mock LLM provider, mock embedder

### Exit criteria
- [x] `/healthz` returns `{"status": "ok"}`
- [x] `/readyz` returns `{"status": "ok", "checks": {"database": "ok"}}`
- [x] Frontend shell renders AGEIS landing page with live backend connection status
- [ ] CI green (Note: streaming test hangs with pytest-asyncio on Windows — fix in Phase 2)

---

## Phase 2: Login — IN PROGRESS

**Started:** 2026-10-27

### What needs to be delivered
- [ ] `users` and `refresh_tokens` models + Alembic migration
- [ ] argon2id password hashing, password validation rules, generic auth error messages
- [ ] Access token (JWT) + rotating refresh token in HttpOnly/Secure/SameSite=Lax cookie
- [ ] Endpoints: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/change-password`, `DELETE /auth/account`
- [ ] Login rate limiting with backoff; CSRF protection on cookie-authenticated writes
- [ ] Frontend: `/login`, `/register` pages with inline validation, protected routes, silent refresh
- [ ] Tests: unit (hashing, JWT), integration (full flows), cross-user access denied
- [ ] Fix pytest-asyncio streaming test hang

### Exit criteria
- [ ] register → login → refresh → logout works end to end
- [ ] Protected routes redirect unauthenticated users to `/login`
