-- Explicit table-level grants for Supabase API roles.
-- Row-Level Security (RLS) policies still enforce row- and actor-level access.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Anonymous visitors: insert-only on requests (no SELECT/UPDATE/DELETE)
GRANT INSERT ON TABLE public.requests TO anon;

-- Authenticated users: minimum required privileges (further restricted by public.is_staff() RLS policies)
GRANT SELECT ON TABLE public.staff_profiles TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.requests TO authenticated;
GRANT SELECT ON TABLE public.providers TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.assignments TO authenticated;
GRANT SELECT, INSERT ON TABLE public.status_events TO authenticated;

-- Service role (server-only): full table access for trusted server operations
GRANT ALL ON TABLE
  public.staff_profiles,
  public.requests,
  public.providers,
  public.assignments,
  public.status_events
TO service_role;
