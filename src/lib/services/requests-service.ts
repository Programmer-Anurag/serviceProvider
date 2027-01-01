import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AssignmentRecord,
  PaginatedRequestsPayload,
  Provider,
  RequestDetailPayload,
  RequestListItem,
  ServiceRequest,
  ServiceType,
  StatusEventRecord,
} from "@/lib/types/domain";
import type { RequestListQuery } from "@/lib/validation/schemas";

interface RawAssignmentRow {
  id: string;
  request_id: string;
  provider_id: string;
  assigned_by: string;
  assigned_at: string;
  ended_at: string | null;
  providers: { name: string; service_type: ServiceType } | null;
  staff_profiles: { name: string } | null;
}

interface RawStatusEventRow {
  id: string;
  request_id: string;
  old_status: ServiceRequest["status"] | null;
  new_status: ServiceRequest["status"];
  changed_by: string | null;
  created_at: string;
  staff_profiles: { name: string } | null;
}

function escapeIlikePattern(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

export async function listStaffRequests(
  supabase: SupabaseClient,
  query: RequestListQuery
): Promise<PaginatedRequestsPayload> {
  const from = (query.page - 1) * query.page_size;
  const to = from + query.page_size - 1;

  let builder = supabase
    .from("requests")
    .select(
      "id, name, phone, service_type, city_area, preferred_date, language, notes, status, created_at, updated_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (query.status) {
    builder = builder.eq("status", query.status);
  }
  if (query.service_type) {
    builder = builder.eq("service_type", query.service_type);
  }
  if (query.city_area) {
    const escaped = escapeIlikePattern(query.city_area);
    builder = builder.ilike("city_area", `%${escaped}%`);
  }
  if (query.search) {
    const escaped = escapeIlikePattern(query.search);
    builder = builder.or(
      `name.ilike.%${escaped}%,phone.ilike.%${escaped}%,city_area.ilike.%${escaped}%`
    );
  }

  const { data: rows, error, count } = await builder.range(from, to);

  if (error) {
    throw error;
  }

  const requestRows = (rows ?? []) as ServiceRequest[];
  const requestIds = requestRows.map((row) => row.id);

  const activeProviderByRequest = new Map<string, string>();
  if (requestIds.length > 0) {
    const { data: activeAssignments, error: assignError } = await supabase
      .from("assignments")
      .select("request_id, providers(name)")
      .in("request_id", requestIds)
      .is("ended_at", null);

    if (assignError) {
      throw assignError;
    }

    for (const row of activeAssignments ?? []) {
      const providerRel = row.providers as unknown as { name: string } | null;
      if (providerRel?.name) {
        activeProviderByRequest.set(row.request_id as string, providerRel.name);
      }
    }
  }

  const items: RequestListItem[] = requestRows.map((row) => ({
    ...row,
    active_provider_name: activeProviderByRequest.get(row.id) ?? null,
  }));

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / query.page_size));

  return {
    items,
    page: query.page,
    pageSize: query.page_size,
    total,
    totalPages,
  };
}

export async function getStaffRequestDetail(
  supabase: SupabaseClient,
  requestId: string
): Promise<RequestDetailPayload | null> {
  const { data: requestRow, error: requestError } = await supabase
    .from("requests")
    .select(
      "id, name, phone, service_type, city_area, preferred_date, language, notes, status, created_at, updated_at"
    )
    .eq("id", requestId)
    .maybeSingle();

  if (requestError) {
    throw requestError;
  }
  if (!requestRow) {
    return null;
  }

  const request = requestRow as ServiceRequest;

  const [assignmentsRes, eventsRes, providersRes] = await Promise.all([
    supabase
      .from("assignments")
      .select(
        "id, request_id, provider_id, assigned_by, assigned_at, ended_at, providers(name, service_type), staff_profiles(name)"
      )
      .eq("request_id", requestId)
      .order("assigned_at", { ascending: false }),
    supabase
      .from("status_events")
      .select(
        "id, request_id, old_status, new_status, changed_by, created_at, staff_profiles(name)"
      )
      .eq("request_id", requestId)
      .order("created_at", { ascending: true }),
    supabase
      .from("providers")
      .select("id, name, service_type, created_at")
      .eq("service_type", request.service_type)
      .order("name", { ascending: true }),
  ]);

  if (assignmentsRes.error) {
    throw assignmentsRes.error;
  }
  if (eventsRes.error) {
    throw eventsRes.error;
  }
  if (providersRes.error) {
    throw providersRes.error;
  }

  const assignments: AssignmentRecord[] = (
    (assignmentsRes.data ?? []) as unknown as RawAssignmentRow[]
  ).map((row) => ({
    id: row.id,
    request_id: row.request_id,
    provider_id: row.provider_id,
    provider_name: row.providers?.name ?? "Unknown provider",
    provider_service_type: row.providers?.service_type ?? request.service_type,
    assigned_by: row.assigned_by,
    assigned_by_name: row.staff_profiles?.name ?? "Staff member",
    assigned_at: row.assigned_at,
    ended_at: row.ended_at,
  }));

  const statusEvents: StatusEventRecord[] = (
    (eventsRes.data ?? []) as unknown as RawStatusEventRow[]
  ).map((row) => ({
    id: row.id,
    request_id: row.request_id,
    old_status: row.old_status,
    new_status: row.new_status,
    changed_by: row.changed_by,
    changed_by_name: row.staff_profiles?.name ?? null,
    created_at: row.created_at,
  }));

  const activeAssignment =
    assignments.find((assignment) => assignment.ended_at === null) ?? null;

  return {
    request,
    activeAssignment,
    assignments,
    statusEvents,
    compatibleProviders: (providersRes.data ?? []) as Provider[],
  };
}
