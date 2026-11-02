AGEIS: Build Phases and Checklist

Work one phase at a time. Do not start a phase until the previous phase's exit criteria are all checked. After each phase: run the verification commands, commit, update docs/PROGRESS.md.

Phase

Name

What it delivers

1

Foundation

Project setup, database, automated checks, and a fake AI for testing

2

Login

Secure sign-up, login, logout, and account deletion

3

Tasks and deadlines

Create, filter, and complete tasks, plus a goal-to-subtasks planner

4

AI chat

Live streaming chat with saved history

5

Notes and documents

Upload PDFs and Word files, get summaries, and ask questions with cited sources

6

Memory

The user sees, edits, deletes, pauses, and exports everything the AI remembers

7

Dashboard

Today’s plan, progress, and chat actions that need the user’s confirmation

8

Hardening

Security, accessibility, speed, and measured AI quality tests

9

Deployment

A live public website on free hosting, with full documentation and a demo

10

Extras

Google Calendar and voice, added only after everything else works

Phase 1: Foundation

Goal: Repo, tooling, CI, config, database with migrations, health endpoints, logging, docker-compose, frontend shell, mock LLM and mock embedder.

[ ] Monorepo with backend/, frontend/, docs/, scripts/, .github/workflows/

[ ] FastAPI app factory, config loader (fails fast on missing required env vars), .env.example

[ ] SQLAlchemy 2.0 async + Alembic; SQLite for dev/tests, Postgres-ready

[ ] /healthz and /readyz endpoints; structured JSON logging with request IDs

[ ] LLMProvider and Embedder interfaces with mock implementations

[ ] Next.js (App Router, TypeScript strict) + Tailwind shell with typed API client

[ ] ruff, mypy, eslint, prettier configured and clean

[ ] Dockerfile (backend) and docker-compose.yml (full local stack)

[ ] GitHub Actions: lint, type-check, test, build

[ ] Exit: docker compose up runs, CI green, /healthz returns OK

Phase 2: Login

Goal: Register, login, logout, refresh, change password, delete account.

[ ] users and refresh_tokens models + migration

[ ] argon2id hashing, password rules, generic auth error messages

[ ] Access token + rotating refresh token in HttpOnly/Secure/SameSite cookie

[ ] Endpoints: register, login, logout, refresh, me, change-password, delete account

[ ] Login rate limiting with backoff; CSRF protection on cookie-authenticated writes

[ ] Frontend: login/register pages, inline validation, protected routes, silent refresh

[ ] Tests: unit, integration, cross-user access denied

[ ] Exit: register → login → refresh → logout works end to end

Phase 3: Task and Deadline Manager

Goal: Full task management with deadlines.

[ ] tasks model + migration (status, priority, due_at, subtasks, estimate, recurrence-lite)

[ ] CRUD API with filters (today, upcoming, overdue, priority, status), sort, search, bulk complete

[ ] UTC storage, user-timezone display; day-boundary and DST tests

[ ] Natural-language quick-add with user confirmation + deterministic fallback parser

[ ] Goal-to-action planner (goal + deadline → editable subtask breakdown) and re-plan for overdue work

[ ] Task UI: list, board or filters, edit dialog, empty/loading/error states

[ ] Authorization tests for every endpoint

[ ] Exit: Playwright test passes: create → complete → overdue logic

Phase 4: AI Chat

Goal: Streaming, context-aware chat with history.

[ ] Provider adapters: groq, gemini, ollama, mock, selected by LLM_PROVIDER

[ ] conversations and messages models + migration

[ ] POST /chat/stream over Server-Sent Events; persists both messages

[ ] Context builder with token budget (system prompt, recent messages, due-soon tasks)

[ ] Chat UI: conversation list, rename/delete, markdown, copy, stop, regenerate, retry on error

[ ] Rate limiting on chat endpoints; provider errors handled gracefully

[ ] Versioned prompt templates in ai/prompts/

[ ] Exit: streaming works with mock and one real provider; tests pass

Phase 5: Notes and Documents

Goal: Notes, document upload, summaries, searchable knowledge with citations.

[ ] notes, documents, chunks models + migration; VectorStore interface (pgvector + SQLite fallback)

[ ] Notes CRUD with Markdown editor, tags, keyword + semantic search

[ ] Upload validation by content type, size and page limits, safe temp files

[ ] Pipeline: extract (pypdf, python-docx, txt/md) → chunk with page/section metadata → embed → store

[ ] Summary generation (map-reduce for long documents) with key points and suggested tasks as proposals

[ ] Background processing with status polling; clear failed state and messages

[ ] "Ask this document" and global knowledge search with source references

[ ] Clear message for scanned PDFs with no text layer

[ ] Prompt-injection hygiene: document text treated as untrusted data; test included

[ ] Exit: upload a PDF → get summary → ask a question → answer shows correct citation

Phase 6: User-Controlled Memory

Goal: Memory the user can see, edit, delete, pause, export.

[ ] memories, user_settings, activity_log models + migration

[ ] Memory page grouped by category with source, date, and usage count

[ ] Add, edit, delete, archive, pause-all toggle, export JSON, wipe all, optional retention period

[ ] AI can only propose memories; proposals inbox with approve/reject

[ ] Filter blocking automatic storage of sensitive data (passwords, ID/card numbers, health details); test included

[ ] Chat uses active memories only when memory is enabled; "memory used" disclosure in answers

[ ] Memory audit timeline from activity_log

[ ] Exit: user can see, edit, delete and pause memory; nothing is saved without approval

Phase 7: Dashboard, Planner, Privacy, Confirmed Actions

Goal: Today's plan and progress, plus safe tool-calling in chat.

[ ] Dashboard API: today's tasks, overdue, next 7 days, completion rate (7/30 days), streak, recent notes/documents

[ ] "Generate today's plan" with one-line reasons; rule-based fallback if the LLM fails

[ ] Dashboard p95 under 300 ms on seed data (test or benchmark)

[ ] Chat tools with validated schemas: create_task, update_task, list_tasks, create_note, search_knowledge, propose_memory

[ ] Proposed-action cards with Confirm / Edit / Dismiss; only confirmed actions run

[ ] Every executed action logged with success/failure and shown back to the user

[ ] Privacy page: stored data overview, export all data, delete account, active sessions with revoke, activity history, current LLM provider note

[ ] Exit: dashboard renders from real data; confirm flow works and is audited

Phase 8: Hardening and Evaluation

Goal: Security, accessibility, performance, measured AI quality.

[ ] Strict CORS, security headers (CSP etc.), upload limits, request size limits

[ ] pip-audit and npm audit in CI

[ ] No secrets or personal data in logs; account deletion verified to remove all data

[ ] Accessibility: keyboard navigation, labels, focus states, AA contrast, Lighthouse accessibility ≥ 90

[ ] Works at 360 px width; lightweight /login and /dashboard

[ ] Backend coverage ≥ 80% on services and repositories

[ ] Eval harness: task-extraction accuracy (≥ 30 samples), summary faithfulness (5 docs), retrieval hit-rate@5, tool-call validity, injection refusal, latency and token usage

[ ] docs/EVAL_REPORT.md generated from real runs only

[ ] Exit: all quality bars met; report contains real numbers

Phase 9: Deployment and Documentation

Goal: Public, working free-tier deployment with full docs.

[ ] Free Postgres (Neon or Supabase) with pgvector; alembic upgrade head applied

[ ] Backend on Render (or Fly.io) with Dockerfile, render.yaml, health check, env vars table

[ ] "Waking up server" state in the frontend for free-tier cold starts

[ ] Frontend on Vercel with NEXT_PUBLIC_API_URL set; preview vs production

[ ] CI/CD: PR checks; deploy on main

[ ] scripts/smoke.sh passes against the live URL

[ ] Seed script scripts/seed_demo.py and docs/DEMO_SCRIPT.md

[ ] Docs complete: README.md, ARCHITECTURE.md, API.md, PROGRESS.md, EVAL_REPORT.md, RUNBOOK.md, PRIVACY.md, FEATURE_MATRIX.md

[ ] Rollback and backup/export notes written

[ ] Final self-review: known limitations, accepted risks, what is not done

[ ] Exit: public URL works; smoke test passes

Phase 10: Integrations and Voice (only after Phase 9)

Goal: One safe integration, then voice. Each behind a feature flag.

[ ] Google Calendar OAuth 2.0 with least-privilege scopes

[ ] Read events into the dashboard

[ ] Create events only after an explicit confirmation card

[ ] OAuth tokens encrypted at rest; revocable in settings

[ ] Voice: Web Speech API mic button (push-to-talk) and read-aloud toggle; hidden when unsupported

[ ] Tests for both features, including the confirmation requirement

[ ] Exit: both features work behind flags and are documented

Final acceptance (all of these must be true)

[ ] All six MVP features work end to end: login, AI chat, tasks and deadlines, notes and document summaries, user-controlled memory, dashboard

[ ] App runs fully with LLM_PROVIDER=mock and no API keys

[ ] No paid service is required anywhere

[ ] Nothing is stored in memory without user approval; no consequential action runs without confirmation

[ ] CI is green; migrations apply from an empty database

[ ] Public deployment is live and the smoke test passes

[ ] Documentation is complete and contains no claims of uniqueness or guaranteed outcomes