# Decisions Log

## Key Technical Choices & Trade-offs

1. **Single Next.js App Router full-stack app**
   - Keeps UI pages, server-side auth guards, Zod validation, and Route Handlers in one repository with shared TypeScript types.
   - Avoids operating a separate Express API service and CORS/deployment overhead for a compact core scope.

2. **Supabase PostgreSQL + Supabase Auth + RLS**
   - Relational schema with foreign keys, enums, CHECK constraints, and partial unique indexes enforces data integrity at the database layer.
   - Row-Level Security (`RLS`) plus `public.is_staff()` provides defense in depth alongside server-side Route Handler checks.

3. **Transactional Postgres RPCs for atomic writes**
   - `create_public_request` creates the request and initial `status_events` row atomically and returns the UUID without granting anonymous `SELECT` access on `requests`.
   - `assign_request_provider` locks the request row (`FOR UPDATE`), verifies status and service-type compatibility, ends any active assignment, and inserts the new assignment row in one transaction.
   - `transition_request_status` locks the request row (`FOR UPDATE`), enforces sequential status transitions and the active-assignment requirement for `contacted -> matched`, updates `requests.status`, and inserts the `status_events` audit row in one transaction.

4. **Server-only `SUPABASE_SERVICE_ROLE_KEY` scoped narrowly**
   - Guarded by `import "server-only"` in `src/lib/supabase/admin.ts` and used solely in `POST /api/requests` to execute `create_public_request`.
   - Staff routes execute with the authenticated user's session client so RLS applies to every staff query and mutation.

5. **Fixed service type slugs**
   - Stored as stable slugs (`plumbing`, `electrical`, `cleaning`, `carpentry`, `ac_repair`, `appliance_repair`) with display labels mapped in the UI. Enforced in both Zod and PostgreSQL CHECK constraints.

6. **Redirecting `/staff/dashboard` to `/staff/requests`**
   - The spec explicitly states `/staff/dashboard` may redirect to requests and warns against adding optional analytics. Redirecting directly keeps the console focused on the required workflow.

## Assumptions Made

- **Phone format**: Accepts practical international and local formats containing 7–15 digits (`+`, spaces, hyphens, parentheses allowed) without enforcing a single country format.
- **Preferred date**: Rejects malformed calendar dates (e.g., `2027-02-30`). Does not restrict past/future dates since the spec instructs not to invent extra date restrictions.
- **Language values**: Stored as `'English'` or `'Hindi'` directly, matching the spec's requirement and PostgreSQL CHECK constraint.
- **Staff login method**: Implemented email/password sign-in via Supabase Auth.

## Features Intentionally Skipped (Out of Scope)

- Dashboard analytics/count cards
- Duplicate-request warnings
- Provider recommendation/ranking
- Rate limiting/bot guard
- CSV export
- Calendar/agenda view
- Public staff registration, customer accounts, payments, notifications, file uploads, provider CRUD

## AI Coding-Agent Disclosure

This repository was scaffolded and implemented with assistance from an AI coding agent (Antigravity) based on the provided Request Intake & Ops Console implementation specification PDF. Assistance covered project structure, SQL schema/migrations/RLS/RPC authoring, shared Zod schemas and business rules, Next.js Route Handlers, UI components, Vitest unit tests, and initial documentation. The developer should review and be able to explain every module, policy, and transaction before submission.

## Time Spent

- Not yet recorded by the developer — please update with actual hours spent during review, Supabase setup, testing, deployment, and walkthrough recording.
