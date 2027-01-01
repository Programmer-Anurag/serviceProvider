# Implementation Guide (DOCUMENT.md)

Concise technical reference kept in sync with the repository. Does not replace `README.md` or `DECISIONS.md`.

## Scope

- Public request submission without login (`/request` → `/request/success`).
- Protected staff operations console (`/staff/login` → `/staff/requests` → `/staff/requests/[id]`).
- No optional stretch goals (no analytics/count cards, duplicate warnings, ranking, rate limiting, CSV export, calendar views, uploads, notifications, payments, provider CRUD, or public registration).

## Routes

| Route | Access | File |
| --- | --- | --- |
| `/` | Public | `src/app/page.tsx` |
| `/request` | Public | `src/app/request/page.tsx` |
| `/request/success` | Public | `src/app/request/success/page.tsx` |
| `/staff/login` | Public | `src/app/staff/login/page.tsx` |
| `/staff/dashboard` | Staff | `src/app/staff/dashboard/page.tsx` (redirects to `/staff/requests`) |
| `/staff/requests` | Staff | `src/app/staff/requests/page.tsx` |
| `/staff/requests/[id]` | Staff | `src/app/staff/requests/[id]/page.tsx` |

## Data Model

Defined in `supabase/migrations/20250101000000_init_schema.sql` with explicit API-role table grants in `supabase/migrations/20250102000000_grants.sql`, seeded by `supabase/seed.sql`.

- `public.request_status` enum: `'new' | 'contacted' | 'matched' | 'closed'`.
- `staff_profiles`: `id`, `auth_user_id` (unique FK → `auth.users`), `name`, `created_at`.
- `requests`: `id`, `name`, `phone`, `service_type`, `city_area`, `preferred_date`, `language`, `notes`, `status`, `created_at`, `updated_at`.
- `providers`: `id`, `name`, `service_type`, `created_at` (unique `(name, service_type)`).
- `assignments`: `id`, `request_id`, `provider_id`, `assigned_by`, `assigned_at`, `ended_at`. Partial unique index `assignments_one_active_per_request_idx` guarantees at most one row with `ended_at IS NULL` per `request_id`.
- `status_events`: `id`, `request_id`, `old_status` (nullable for initial creation), `new_status`, `changed_by` (nullable for customer submission), `created_at`. Append-only.

## Business Invariants

Implemented in `src/lib/rules/request-rules.ts` and mirrored transactionally in PostgreSQL RPCs:

- **Status lifecycle**: `new → contacted → matched → closed`. Skipped, backward, repeated, and post-`closed` transitions are rejected (`409`).
- **Matched prerequisite**: `contacted → matched` requires an active assignment (`ended_at IS NULL`).
- **Provider compatibility**: `provider.service_type` must equal `request.service_type`.
- **Closed lock**: Closed requests cannot be assigned, reassigned, or reopened.
- **Reassignment history**: Reassigning sets `ended_at = now()` on the prior active row and inserts a new row in the same transaction.

## Security Rules

- `SUPABASE_SERVICE_ROLE_KEY` is only read in `src/lib/supabase/admin.ts` (`import "server-only"`).
- `POST /api/requests` validates with `publicRequestSchema` and calls `create_public_request` RPC.
- Anonymous visitors have `INSERT`-only access to `requests` (`status = 'new'`) and zero `SELECT`/`UPDATE`/`DELETE` access on any table.
- All `/api/staff/*` routes call `requireStaffApi()` to verify the Supabase Auth user and `staff_profiles` membership (`401` unauthenticated, `403` non-staff).
- Staff pages call `requireStaffPage()`. Unauthenticated users redirect to `/staff/login`; authenticated users missing a `staff_profiles` row redirect to `/staff/login?error=not_staff` with a clear banner.
- `staffLoginSchema` requires a valid email and non-empty password (`min(1)`) so login does not enforce signup password-length rules.
- Staff identity (`assigned_by`, `changed_by`) and current request status are always derived server-side/from PostgreSQL, never trusted from the client.
- RLS is enabled on all 5 tables with `public.is_staff()` gating staff access.
- Explicit minimal SQL `GRANT` statements (`20250102000000_grants.sql`) grant `anon` `INSERT`-only on `requests`, `authenticated` least-privilege CRUD matching RLS policies, and `service_role` full access for server-only operations.

## Key Modules

- `src/lib/types/domain.ts`: Enums, labels, and TypeScript interfaces.
- `src/lib/validation/schemas.ts`: Shared Zod schemas for forms, API bodies, and query params.
- `src/lib/rules/request-rules.ts`: Pure transition, assignment, and reassignment rule functions.
- `src/lib/services/requests-service.ts`: Server-only Supabase query helpers for staff list and detail views.
- `src/lib/api/http.ts`: Consistent JSON response helpers.
- `tests/`: Vitest unit tests.

## Verification Status

| Feature | Status | Notes |
| --- | --- | --- |
| Public form validation & submission (`/request`, `POST /api/requests`) | Verified | Client validation, `400` on invalid server payload, `201` returning UUID, redirects to `/request/success?id=...` |
| Unauthenticated blocking (`/staff/*`, `/api/staff/*`) | Verified | Pages redirect to `/staff/login`; all 4 staff API endpoints return `401` |
| RLS anonymous isolation | Verified | `anon` `SELECT` blocked on all 5 tables; `anon` `INSERT` with `status = 'closed'` rejected |
| Staff login & `staff_profiles` gate | Verified | Auth redirects unlinked users to `/staff/login?error=not_staff`; grants + profile row unblock console |
| Status transitions & audit timeline | Verified | Enforced atomically by `transition_request_status` RPC; 4 `status_events` recorded end-to-end |
| Provider assignment & reassignment history | Verified | Enforced atomically by `assign_request_provider` RPC; mismatch & closed rejected; 1 active row retained |
| Unit tests, typecheck, lint | Verified | Vitest `16/16`, `tsc --noEmit` 0 errors, `next lint` 0 warnings/errors |
