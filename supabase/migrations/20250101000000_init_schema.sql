-- Request Intake & Ops Console
-- Initial database schema, constraints, indexes, RLS policies, and transactional RPCs.

-- 1. Enum type for request status lifecycle
CREATE TYPE public.request_status AS ENUM (
  'new',
  'contacted',
  'matched',
  'closed'
);

-- 2. Staff profiles linked to Supabase Auth users (no public self-registration)
CREATE TABLE public.staff_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL UNIQUE REFERENCES auth.users (id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Public customer service requests
CREATE TABLE public.requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  phone TEXT NOT NULL CHECK (char_length(btrim(phone)) BETWEEN 7 AND 25),
  service_type TEXT NOT NULL CHECK (
    service_type IN (
      'plumbing',
      'electrical',
      'cleaning',
      'carpentry',
      'ac_repair',
      'appliance_repair'
    )
  ),
  city_area TEXT NOT NULL CHECK (char_length(btrim(city_area)) BETWEEN 1 AND 120),
  preferred_date DATE NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('English', 'Hindi')),
  notes TEXT NULL CHECK (notes IS NULL OR char_length(notes) <= 1000),
  status public.request_status NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Seeded provider directory
CREATE TABLE public.providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  service_type TEXT NOT NULL CHECK (
    service_type IN (
      'plumbing',
      'electrical',
      'cleaning',
      'carpentry',
      'ac_repair',
      'appliance_repair'
    )
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (name, service_type)
);

-- 5. Provider assignment history (one active assignment per request)
CREATE TABLE public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.requests (id) ON DELETE RESTRICT,
  provider_id UUID NOT NULL REFERENCES public.providers (id) ON DELETE RESTRICT,
  assigned_by UUID NOT NULL REFERENCES public.staff_profiles (id) ON DELETE RESTRICT,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ NULL,
  CHECK (ended_at IS NULL OR ended_at >= assigned_at)
);

-- 6. Append-only status audit timeline
CREATE TABLE public.status_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.requests (id) ON DELETE RESTRICT,
  old_status public.request_status NULL,
  new_status public.request_status NOT NULL,
  changed_by UUID NULL REFERENCES public.staff_profiles (id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Indexes and integrity constraints
CREATE UNIQUE INDEX assignments_one_active_per_request_idx
  ON public.assignments (request_id)
  WHERE ended_at IS NULL;

CREATE INDEX requests_created_at_idx
  ON public.requests (created_at DESC, id DESC);

CREATE INDEX requests_status_idx
  ON public.requests (status);

CREATE INDEX requests_service_type_idx
  ON public.requests (service_type);

CREATE INDEX requests_city_area_idx
  ON public.requests (city_area);

CREATE INDEX requests_status_service_created_idx
  ON public.requests (status, service_type, created_at DESC);

CREATE INDEX assignments_request_id_idx
  ON public.assignments (request_id, assigned_at DESC);

CREATE INDEX status_events_request_id_idx
  ON public.status_events (request_id, created_at ASC);

CREATE INDEX providers_service_type_idx
  ON public.providers (service_type);

-- 8. Automatically keep requests.updated_at fresh on UPDATE
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER requests_set_updated_at
  BEFORE UPDATE ON public.requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 9. Helper function for staff authorization in RLS policies
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles
    WHERE auth_user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated, service_role;

-- 10. Enable Row-Level Security on all tables
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_events ENABLE ROW LEVEL SECURITY;

-- staff_profiles: staff can read profiles; no anonymous access; no client writes
CREATE POLICY staff_profiles_staff_select
  ON public.staff_profiles
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

-- requests: anonymous visitors can INSERT only (status must be 'new'); NO anonymous SELECT/UPDATE/DELETE
CREATE POLICY requests_anon_insert
  ON public.requests
  FOR INSERT
  TO anon
  WITH CHECK (status = 'new');

CREATE POLICY requests_staff_select
  ON public.requests
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

CREATE POLICY requests_staff_update
  ON public.requests
  FOR UPDATE
  TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- providers: staff read-only; no anonymous access
CREATE POLICY providers_staff_select
  ON public.providers
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

-- assignments: staff can read, insert, and update (to set ended_at on reassignment); no delete
CREATE POLICY assignments_staff_select
  ON public.assignments
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

CREATE POLICY assignments_staff_insert
  ON public.assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff());

CREATE POLICY assignments_staff_update
  ON public.assignments
  FOR UPDATE
  TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- status_events: append-only audit log; staff can read and insert; no update or delete
CREATE POLICY status_events_staff_select
  ON public.status_events
  FOR SELECT
  TO authenticated
  USING (public.is_staff());

CREATE POLICY status_events_staff_insert
  ON public.status_events
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff());

-- 11. Transactional RPC: create a public request and its initial status event atomically
CREATE OR REPLACE FUNCTION public.create_public_request(
  p_name TEXT,
  p_phone TEXT,
  p_service_type TEXT,
  p_city_area TEXT,
  p_preferred_date DATE,
  p_language TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request_id UUID;
BEGIN
  INSERT INTO public.requests (
    name,
    phone,
    service_type,
    city_area,
    preferred_date,
    language,
    notes,
    status
  ) VALUES (
    btrim(p_name),
    btrim(p_phone),
    p_service_type,
    btrim(p_city_area),
    p_preferred_date,
    p_language,
    NULLIF(btrim(COALESCE(p_notes, '')), ''),
    'new'
  )
  RETURNING id INTO v_request_id;

  INSERT INTO public.status_events (
    request_id,
    old_status,
    new_status,
    changed_by
  ) VALUES (
    v_request_id,
    NULL,
    'new',
    NULL
  );

  RETURN v_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_public_request(TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_public_request(TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT) TO service_role;

-- 12. Transactional RPC: assign or reassign a provider atomically
CREATE OR REPLACE FUNCTION public.assign_request_provider(
  p_request_id UUID,
  p_provider_id UUID,
  p_assigned_by UUID
)
RETURNS TABLE (
  assignment_id UUID,
  request_id UUID,
  provider_id UUID,
  assigned_by UUID,
  assigned_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  previous_assignment_id UUID
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_request public.requests%ROWTYPE;
  v_provider public.providers%ROWTYPE;
  v_prev_id UUID;
  v_new_assignment public.assignments%ROWTYPE;
BEGIN
  SELECT * INTO v_request
  FROM public.requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REQUEST_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_request.status = 'closed' THEN
    RAISE EXCEPTION 'REQUEST_CLOSED' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_provider
  FROM public.providers
  WHERE id = p_provider_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROVIDER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_provider.service_type <> v_request.service_type THEN
    RAISE EXCEPTION 'SERVICE_TYPE_MISMATCH' USING ERRCODE = 'P0001';
  END IF;

  -- Close any existing active assignment before inserting the new row
  UPDATE public.assignments
  SET ended_at = now()
  WHERE public.assignments.request_id = p_request_id
    AND public.assignments.ended_at IS NULL
  RETURNING id INTO v_prev_id;

  INSERT INTO public.assignments (
    request_id,
    provider_id,
    assigned_by
  ) VALUES (
    p_request_id,
    p_provider_id,
    p_assigned_by
  )
  RETURNING * INTO v_new_assignment;

  RETURN QUERY SELECT
    v_new_assignment.id,
    v_new_assignment.request_id,
    v_new_assignment.provider_id,
    v_new_assignment.assigned_by,
    v_new_assignment.assigned_at,
    v_new_assignment.ended_at,
    v_prev_id;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_request_provider(UUID, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_request_provider(UUID, UUID, UUID) TO authenticated, service_role;

-- 13. Transactional RPC: update request status and insert audit event atomically
CREATE OR REPLACE FUNCTION public.transition_request_status(
  p_request_id UUID,
  p_target_status public.request_status,
  p_changed_by UUID
)
RETURNS TABLE (
  request_id UUID,
  old_status public.request_status,
  new_status public.request_status,
  event_id UUID,
  event_created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_request public.requests%ROWTYPE;
  v_has_active_assignment BOOLEAN;
  v_updated_at TIMESTAMPTZ;
  v_event public.status_events%ROWTYPE;
BEGIN
  SELECT * INTO v_request
  FROM public.requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REQUEST_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_request.status = 'closed' THEN
    RAISE EXCEPTION 'REQUEST_CLOSED' USING ERRCODE = 'P0001';
  END IF;

  IF NOT (
    (v_request.status = 'new' AND p_target_status = 'contacted')
    OR (v_request.status = 'contacted' AND p_target_status = 'matched')
    OR (v_request.status = 'matched' AND p_target_status = 'closed')
  ) THEN
    RAISE EXCEPTION 'INVALID_STATUS_TRANSITION' USING ERRCODE = 'P0001';
  END IF;

  IF v_request.status = 'contacted' AND p_target_status = 'matched' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.assignments
      WHERE public.assignments.request_id = p_request_id
        AND public.assignments.ended_at IS NULL
    ) INTO v_has_active_assignment;

    IF NOT v_has_active_assignment THEN
      RAISE EXCEPTION 'ACTIVE_ASSIGNMENT_REQUIRED' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.requests
  SET status = p_target_status
  WHERE id = p_request_id
  RETURNING public.requests.updated_at INTO v_updated_at;

  INSERT INTO public.status_events (
    request_id,
    old_status,
    new_status,
    changed_by
  ) VALUES (
    p_request_id,
    v_request.status,
    p_target_status,
    p_changed_by
  )
  RETURNING * INTO v_event;

  RETURN QUERY SELECT
    p_request_id,
    v_request.status,
    p_target_status,
    v_event.id,
    v_event.created_at,
    v_updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.transition_request_status(UUID, public.request_status, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_request_status(UUID, public.request_status, UUID) TO authenticated, service_role;
