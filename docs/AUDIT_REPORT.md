# AGEIS Step A — Audit Report
**Date:** 2026-10-27  
**Auditor:** Principal Engineer (AI)

---

## 1. Files Present vs Handoff Claims

| Handoff Claim | Present? | Notes |
|---|---|---|
| `app/api/auth.py` | ✅ | 298 lines, complete |
| `app/api/deps.py` | ✅ | `get_current_user` + `CurrentUser` alias |
| `app/api/health.py` | ✅ | `/healthz` + `/readyz` |
| `app/api/schemas/auth.py` | ✅ | RegisterRequest, LoginRequest, etc. |
| `app/models/user.py` | ✅ | User + RefreshToken |
| `app/repositories/auth.py` | ✅ | UserRepository + RefreshTokenRepository |
| `app/services/auth/security.py` | ✅ | Argon2id, JWT, refresh token utils |
| `alembic/versions/001_add_users_and_refresh_tokens.py` | ✅ | Manually written, never run |
| `tests/test_security.py` | ✅ | 18 unit tests |
| `tests/test_auth.py` | ✅ | 19 integration tests, never passed |
| `tests/conftest.py` | ✅ | Rewritten — but has hang bug |
| `frontend/src/contexts/auth-context.tsx` | ✅ | AuthProvider, useAuth |
| `frontend/src/app/login/page.tsx` | ✅ | |
| `frontend/src/app/register/page.tsx` | ✅ | |
| `frontend/src/components/protected-route.tsx` | ✅ | |
| `frontend/src/app/dashboard/page.tsx` | ✅ | Stub only |
| `docs/DECISIONS.md` | ❌ MISSING | Spec requires it |
| `docs/PROGRESS.md` | ❌ WRONG LOCATION | In `backend/` not `docs/` |

---

## 2. Phase 2 Gaps (Present in Code vs Required by Spec)

| Gap | Status |
|---|---|
| Login rate limiting (per IP + email) | ❌ `slowapi` imported in main.py but ZERO `@limiter.limit` decorators on auth routes |
| CSRF protection for cookie-authenticated writes | ❌ Completely absent |
| Common-password check | ❌ Absent from `validate_password_strength` |
| Active-session listing endpoint (`GET /auth/sessions`) | ❌ Absent |
| Logout-everywhere endpoint (`DELETE /auth/sessions`) | ❌ Absent |
| Cross-user authorization tests | ❌ Absent (single test tries but doesn't truly isolate) |
| Account deletion cascade test | ❌ Test exists but never ran |
| Enumeration-safe register (currently returns 409 with clear message) | ⚠️ DECISION NEEDED |
| `asyncio_default_fixture_loop_scope` in pytest config | ❌ Missing — causes Windows hang |
| Argon2 off event loop in tests | ❌ Missing — `hash_password` blocks event loop during tests |
| Testing settings with cheap Argon2 params | ❌ Missing |
| Migration ever applied to clean DB | ❌ Never verified |
| `unused import` — `os` in security.py | ⚠️ Ruff will flag this |
| `unused import` — `Request, status, JSONResponse` in main.py | ⚠️ Ruff will flag these |
| `TYPE_CHECKING: pass` in repositories/auth.py | ⚠️ Dead code |

---

## 3. Spec Decisions Resolved

Per master prompt section 5:
- **Task status:** `todo | in_progress | done | cancelled`
- **Task priority:** `low | medium | high | urgent` stored as enum, DB as VARCHAR
- **Subtasks:** `parent_task_id` self-reference FK
- **Recurrence:** RRULE subset (daily/weekly/monthly, interval, until)
- **Timezone:** UTC storage; `timezone` field added to `users` table
- **Register enumeration:** Return 409 with the SAME message as "email already exists" — do NOT change to 200 (that would be misleading). Document this decision. An attacker can still enumerate via timing; we add rate limiting to mitigate.

---

## 4. Root Cause of Pytest Hang

`hash_password` calls `_ph.hash()` (Argon2, CPU-bound, ~200ms). When called inside an `async` test function with no `await asyncio.to_thread(...)`, it **blocks the event loop** for long enough that pytest-asyncio's internal timer fires and deadlocks. Fix: run all Argon2 operations in `asyncio.to_thread()` in production code, AND use fast testing parameters for tests via a `TESTING=1` settings flag.

