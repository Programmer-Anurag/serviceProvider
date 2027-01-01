# Request Intake & Ops Console

A full-stack Next.js App Router and Supabase application providing:

1. A **public customer request intake form** (`/request`) requiring no login, with client- and server-side validation and a confirmation screen displaying only the generated request ID (`/request/success`).
2. A **protected staff operations console** (`/staff/requests`, `/staff/requests/[id]`) backed by Supabase Auth, `staff_profiles` authorization, PostgreSQL Row-Level Security (RLS), transactional RPC updates, provider assignment/reassignment history, and an append-only status audit timeline.

## Features

- Public request submission (`new` initial status, initial `status_events` entry, returns request ID only).
- Staff email/password sign-in via Supabase Auth (`/staff/login`).
- Searchable, filterable (status, service type, city/area), paginated request list with loading, empty, and error states.
- Request detail view showing all submitted fields, current status, status audit timeline, and provider assignment history.
- Server-enforced sequential status transitions (`new -> contacted -> matched -> closed`), requiring an active provider assignment before transitioning `contacted -> matched`.
- Seeded provider assignment and reassignment enforcing service-type compatibility, blocking closed requests, and preserving full assignment history with a partial unique index ensuring at most one active assignment per request.

Out-of-scope stretch goals (analytics/count cards, duplicate warnings, provider ranking, rate limiting, CSV export, calendar views, public staff registration, file uploads, provider CRUD) are intentionally omitted.

## Prerequisites

- Node.js 20+ (tested on Node 24)
- npm 10+
- A Supabase project (cloud or local via Supabase CLI)

## Local Setup & Run Commands

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local` with your Supabase credentials, apply the SQL migration and seed script, provision an initial staff account (see below), and start the dev server:

```bash
npm run dev
```

Useful scripts:

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm run test        # Vitest unit tests
npm run build       # Production build
```

## Environment Variables

See [`.env.example`](.env.example):

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public / Client & Server | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public / Client & Server | Your Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Used solely by `src/lib/supabase/admin.ts` inside `POST /api/requests` to call the transactional `create_public_request` RPC without granting anonymous `SELECT` access. Never exposed to the browser. |

## Database Setup, Migrations, and Seed

1. Run [`supabase/migrations/20250101000000_init_schema.sql`](supabase/migrations/20250101000000_init_schema.sql) in the Supabase SQL Editor (or via `supabase db push` / local CLI).
2. Run [`supabase/migrations/20250102000000_grants.sql`](supabase/migrations/20250102000000_grants.sql) to apply explicit minimal table-level `GRANT` statements for `anon`, `authenticated`, and `service_role` (required on Supabase projects without default table grants).
3. Run [`supabase/seed.sql`](supabase/seed.sql) to insert the seeded providers. The script is idempotent (`ON CONFLICT DO NOTHING`).

### Provisioning the Initial Staff Account

Public staff registration is intentionally disabled. To create a staff user:

1. In the Supabase Dashboard, open **Authentication → Users → Add user** and create a user with an email and password.
2. Copy the created user's UUID (`auth.users.id`).
3. Run the following SQL in the Supabase SQL Editor:

```sql
INSERT INTO public.staff_profiles (auth_user_id, name)
VALUES ('<auth-user-uuid>', 'Operations Lead')
ON CONFLICT (auth_user_id) DO NOTHING;
```

4. Sign in at `/staff/login` with that email and password.

## Architecture & Server Routes

This is a single Next.js App Router full-stack project with Route Handlers under `src/app/api/`:

| Endpoint | Auth | Behavior |
| --- | --- | --- |
| `POST /api/requests` | Public | Zod-validates payload, calls transactional `create_public_request` RPC via server-only admin client (`status = 'new'`, initial `status_events` row), returns `{ data: { id } }` (201). |
| `GET /api/staff/requests` | Staff | Verifies session + `staff_profiles` row. Supports `search`, `status`, `service_type`, `city_area`, `page`, `page_size`. |
| `GET /api/staff/requests/[id]` | Staff | Verifies session + `staff_profiles` row. Returns request details, active & historical assignments, status events, and compatible providers. |
| `PATCH /api/staff/requests/[id]/status` | Staff | Verifies session + `staff_profiles` row. Enforces transition rules and active-assignment prerequisite, then calls transactional `transition_request_status` RPC. |
| `POST /api/staff/requests/[id]/assignment` | Staff | Verifies session + `staff_profiles` row. Validates provider existence and service-type match, rejects closed requests, then calls transactional `assign_request_provider` RPC. |

All staff pages (`/staff/dashboard`, `/staff/requests`, `/staff/requests/[id]`) are protected by both `src/middleware.ts` and server-side `requireStaffPage()` checks. `/staff/dashboard` redirects to `/staff/requests`.

## Row-Level Security (RLS) & Access Control

RLS is enabled on all five tables (`staff_profiles`, `requests`, `providers`, `assignments`, `status_events`).

- **Anonymous (`anon`)**: Can `INSERT` into `requests` only when `status = 'new'`. Has **no** `SELECT`, `UPDATE`, or `DELETE` access to any table.
- **Authenticated staff (`public.is_staff()`)**: Confirmed via `staff_profiles.auth_user_id = auth.uid()`. Can read `staff_profiles`, `requests`, `providers`, `assignments`, and `status_events`; update `requests`; insert/update `assignments`; and insert (append-only) `status_events`. No `DELETE` policies exist, preserving audit integrity.
- **Authenticated non-staff**: Blocked by both `public.is_staff()` RLS policies and server-side `requireStaffApi()` (returns `403 FORBIDDEN`).
- **Server-only service role**: Used only in `src/lib/supabase/admin.ts` (guarded by `import "server-only"`) for `create_public_request`.

## Testing & Verification

Pure business-rule and validation unit tests live in `tests/` and run with Vitest:

```bash
npm run test
```

- `tests/request-rules.test.ts`: status transitions, active-assignment gating, closed-request guards, provider service-type compatibility, reassignment history semantics (11 tests).
- `tests/validation.test.ts`: Zod validation for public request submission (5 tests).

Live checks verified against the running app (`http://localhost:3000`) and Supabase project:
- Unauthenticated `GET /api/staff/requests`, `GET /api/staff/requests/[id]`, `PATCH /api/staff/requests/[id]/status`, and `POST /api/staff/requests/[id]/assignment` all return `401`.
- Unauthenticated `/staff/requests` redirects to `/staff/login?next=%2Fstaff%2Frequests`.
- Invalid `POST /api/requests` returns `400`; valid `POST /api/requests` returns `201` with `{ data: { id } }` and writes the initial `status_events` row (`NULL -> new`, `changed_by = NULL`).
- Anonymous (`anon`) `SELECT` is blocked on all 5 tables; anonymous `INSERT` with `status = 'closed'` is rejected by RLS.
- Transactional RPCs (`transition_request_status`, `assign_request_provider`) enforce sequential transitions, active-assignment gating before `matched`, service-type compatibility, reassignment history preservation (1 active row), closed-request locking, and full audit trail recording (4 events from creation through `closed`).

## Deployment & Known Limitations

- **Deployment status**: Not deployed yet from this local environment. Deploy directly to Vercel with the three environment variables listed above configured in project settings.
- **Known limitations**:
  - Database/RLS integration checks are not yet wired into an automated CI script (`npm run test` runs the pure Vitest unit suite only).
  - Magic-link sign-in is not included in the login UI; email/password sign-in is implemented.
  - `/staff/dashboard` redirects straight to `/staff/requests` rather than rendering an overview page, keeping scope strictly aligned with the core requirements.
