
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
- [x] CI green

---

## Phase 2: Auth ✅ COMPLETE

**Completed:** 2026-10-28

### What was delivered
- [x] `users` and `refresh_tokens` models + Alembic migration `001_initial_schema.py`
- [x] Argon2id password hashing (async, test-param overrides: time_cost=1, memory_cost=8)
- [x] JWT access token (15 min, with `jti`) + opaque 30-day rotating refresh tokens
- [x] HttpOnly / SameSite=Lax / Secure cookies; CSRF sentinel header (`X-CSRF-Token: ageis`)
- [x] Rate limiting via SlowAPI on auth endpoints
- [x] Endpoints: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/change-password`, `POST /auth/logout-everywhere`, `GET /auth/sessions`, `DELETE /auth/sessions/{id}`, `DELETE /auth/account`
- [x] Frontend: `/login`, `/register` pages, protected routes, silent token refresh, auth context
- [x] Tests: 42 passing (unit hashing, JWT, integration flows, cross-user isolation)
- [x] Playwright E2E: register → login → dashboard → logout

### Exit criteria
- [x] register → login → refresh → logout works end to end
- [x] Protected routes redirect unauthenticated users to `/login`
- [x] Cross-user access returns 401/403

---

## Phase 3: Task & Deadline Manager ✅ COMPLETE

**Completed:** 2026-11-01

### What was delivered
- [x] `tasks` model (self-referencing subtasks) + Alembic `002_add_tasks_and_user_timezone.py`
- [x] `TaskRepository` + `TaskService` with strict user isolation
- [x] Recurrence engine: daily / weekly / monthly rules
- [x] NL quick-add parser (AI-powered: extracts title, priority, due date, estimate)
- [x] Goal-to-action planner: breaks a goal into ordered subtask steps
- [x] Overdue replanner: reschedules missed tasks intelligently
- [x] REST API `/tasks` (CRUD, bulk-complete, quick-add/parse, plan, replan)
- [x] Next.js Task Manager UI: quick-add bar, goal planner modal, subtasks checklist, view tabs (All / Today / Upcoming / Overdue)
- [x] Tests: 86/86 pytest passing; 2 Playwright E2E passing

### Exit criteria
- [x] Tasks CRUD with subtasks works end to end
- [x] Recurrence generates next occurrence on completion
- [x] Goal planner produces actionable steps
- [x] UI renders task list with filters and subtask toggle

---

## Phase 4: AI Chat ✅ COMPLETE

**Completed:** 2026-11-16

### What was delivered
- [x] `conversations` and `messages` tables + Alembic `003_add_conversations_and_messages.py`
- [x] `Conversation` and `Message` SQLAlchemy models with `MessageRole` enum
- [x] LLM Provider adapters:
  - `GroqProvider` — OpenAI-compatible streaming (free tier, `llama-3.3-70b-versatile`)
  - `GeminiProvider` — Google AI Studio SSE streaming (free tier, `gemini-1.5-flash`)
  - `OllamaProvider` — Local Ollama streaming (zero-cost, fully offline)
  - `MockLLMProvider` — always available, no keys needed
- [x] Provider factory in `deps.py` — selected by `LLM_PROVIDER` env var
- [x] Config fields: `groq_model`, `gemini_model`, `ollama_base_url`, `ollama_model`, `chat_max_tokens`, `chat_temperature`, `chat_context_messages`
- [x] `ChatRepository` — full CRUD for conversations and messages (strict user isolation)
- [x] `ContextBuilder` — rolling window of N messages + optional tasks summary + system prompt
- [x] System prompt stored in `backend/app/ai/prompts/system.txt`
- [x] Chat API (`/chat/stream`, `/chat/conversations` CRUD):
  - SSE streaming endpoint (`POST /chat/stream`) — creates/continues conversation, streams token-by-token, persists both messages on completion, handles client disconnect
  - `GET /chat/conversations` — list (newest first)
  - `GET /chat/conversations/{id}` — detail with messages
  - `PATCH /chat/conversations/{id}` — rename (CSRF required)
  - `DELETE /chat/conversations/{id}` — delete (CSRF required)
  - Rate limiting (20 req/min on stream, 60/min on reads)
- [x] Frontend Chat UI:
  - `ChatSidebar` — conversation list, new chat, rename (inline), delete
  - `ChatWindow` — message thread, streaming token display, copy button, stop-generating button, auto-scroll, empty state
  - `ChatInput` — auto-resize textarea, Enter to send, Shift+Enter for newline
  - Dashboard updated with Chat section above Tasks
  - `api-client.ts` extended with `streamChat()`, `listConversations()`, `getConversation()`, `renameConversation()`, `deleteConversation()`
- [x] `sse-starlette` added to requirements.txt
- [x] Tests: **96/96 pytest passing** (10 new Phase 4 chat tests: CRUD, SSE streaming, CSRF, cross-user isolation)
- [x] TypeScript strict: 0 errors; ESLint: 0 errors

### Exit criteria
- [x] `POST /chat/stream` streams SSE tokens and persists user + assistant messages
- [x] New conversation auto-created when no `conversation_id` provided; title = first 60 chars
- [x] Cross-user isolation: User B cannot read, rename, delete, or stream into User A's conversations
- [x] CSRF required on all mutating endpoints
- [x] App runs fully offline with `LLM_PROVIDER=mock` — no API keys required
- [x] Frontend Chat UI renders in dashboard with conversation sidebar and streaming window

---

## Phase 5: Documents & Notes (RAG) 🔜 NEXT

**Status:** Not started

### Planned
- Document upload (PDF, Markdown, plain text)
- Text chunking + embedding pipeline
- Vector similarity search (pgvector or in-memory FAISS)
- RAG-augmented chat with source citations
- Notes editor with AI summarisation

---

## Phase 6: Transparent Memory 🔜 PLANNED

**Status:** Not started

### Planned
- User-controlled context store (editable, inspectable)
- Memory extraction from conversations
- Consent gates for all AI-read operations
- Memory timeline view
