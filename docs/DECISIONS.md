# AGEIS Architecture Decisions Log

> All significant design choices are recorded here with rationale.  
> Format: **DECISION-NNN** | Date | Decision | Rationale | Alternatives considered

---

## DECISION-001 | 2026-10-27 | Task status enum: `todo | in_progress | done | cancelled`

**Decision:** Use the string enum `todo | in_progress | done | cancelled` (not `completed`).  
**Rationale:** Consistent with common task-management vocabulary. `done` is shorter and clearer than `completed`. Stored as a VARCHAR column with a Python `enum.Enum` for type safety.  
**Alternative rejected:** Integer 0–3 (less readable in DB queries and API responses).

---

## DECISION-002 | 2026-10-27 | Task priority: `low | medium | high | urgent` (string enum)

**Decision:** Four-level string enum stored as VARCHAR.  
**Rationale:** Human-readable in API and DB. Orderable by an explicit ordering list in queries.  
**Alternative rejected:** Integer 1–4 (requires a lookup table for display and is error-prone in code).

---

## DECISION-003 | 2026-10-27 | Subtasks: `parent_task_id` FK self-reference (not JSON list)

**Decision:** `tasks.parent_task_id` nullable FK → `tasks.id`. Subtasks are first-class task rows.  
**Rationale:** Subtasks can be independently filtered, completed, re-prioritised, and scheduled. A JSON list is opaque to SQL queries and cannot be indexed.  
**Limitation:** Only one level of nesting is enforced at the application layer (no `depth` column). Nested subtasks of subtasks are not supported in Phase 3.

---

## DECISION-004 | 2026-10-27 | Recurrence: simple RRULE subset

**Decision:** `recurrence_rule` stores a simplified RRULE string: `FREQ=DAILY|WEEKLY|MONTHLY;INTERVAL=N;UNTIL=YYYYMMDD`. Parsed and generated in `app/services/tasks/recurrence.py`.  
**Rationale:** Full RFC 5545 RRULE is complex; a subset covers the 95% use-case without a heavy library dependency.  
**Limitation documented:** Monthly "last day of month" and count-based (`COUNT=N`) rules are not supported.

---

## DECISION-005 | 2026-10-27 | Timezone: UTC storage, `users.timezone` for display

**Decision:** All timestamps stored in UTC. A `timezone` column (IANA tz string, e.g. `"Asia/Kolkata"`) is added to the `users` table in the Phase 3 migration. "Today" and "overdue" logic converts to the user's timezone at the service layer.  
**Rationale:** UTC storage prevents DST bugs. User-facing times are always localised.  
**Alternative rejected:** Storing local time (breaks DST transitions and cross-timezone users).

---

## DECISION-006 | 2026-10-27 | Register email enumeration: 409 on duplicate email

**Decision:** `POST /auth/register` returns HTTP 409 with the message *"An account with this email already exists."* when the email is already registered.  
**Rationale:** A 200 "silent success" would be misleading (the user hasn't actually registered). A 409 is the correct HTTP semantic for a conflict. Timing attacks (to enumerate emails via response time differences) are mitigated by the 5/minute IP-based rate limit on `/auth/register`.  
**Alternative considered:** Always return 200/201 and silently no-op on duplicates. Rejected: confusing UX, violates HTTP semantics, and makes debugging harder.

---

## DECISION-007 | 2026-10-27 | CSRF strategy: static header sentinel with SameSite=Lax

**Decision:** All cookie-authenticated mutating endpoints require `X-CSRF-Token: ageis` header. The frontend sets this header on every state-changing request. SameSite=Lax on all auth cookies provides defence-in-depth.  
**Rationale:** A static sentinel header cannot be set by a cross-origin form (browsers block custom headers on cross-origin requests without a CORS preflight). Combined with SameSite=Lax (which blocks cookies on cross-origin POST initiated by navigation), this is sufficient for modern browsers.  
**Alternative considered:** Double-submit cookie (a separate readable cookie containing a random value). Rejected: adds statefulness/complexity for equivalent security in our threat model.

---

## DECISION-008 | 2026-10-27 | Argon2 parameters: production vs testing

**Decision:**  
- Production: `time_cost=3, memory_cost=65536 (64 MB), parallelism=1` (~200 ms per hash)  
- Testing: `time_cost=1, memory_cost=8 (8 KB), parallelism=1` (~1 ms per hash)  
**Rationale:** OWASP recommends ≥64 MB for production Argon2id. Test parameters must be cheap to keep the test suite fast.  
**How:** `Settings` exposes `argon2_time_cost`, `argon2_memory_cost`, `argon2_parallelism`; test settings override these. The `get_hasher(settings)` function builds the `PasswordHasher` from settings.

---

## DECISION-009 | 2026-10-27 | LLM provider selection and free-tier priority

**Decision:** Provider selected via `LLM_PROVIDER` env var: `mock` (default), `groq` (free tier), `gemini` (AI Studio free tier), `ollama` (local). App fully functional with `mock` and no API keys.  
**Free-tier notes (verified 2026-10-27):** Groq free tier: 30 req/min, 14,400/day. Gemini AI Studio free tier: 60 req/min. Ollama: unlimited local.

---

## DECISION-010 | 2026-10-27 | Notes/Documents vector store

**Decision:** `VectorStore` interface with two implementations: `pgvector` (production Postgres) and a SQLite cosine-similarity fallback using raw numpy operations (local dev/tests). Selected by `VECTOR_STORE` env var or auto-detected from `DATABASE_URL`.  
**Rationale:** pgvector is available on free Neon/Supabase tiers. The SQLite fallback allows running Phase 5 features locally without Postgres.

