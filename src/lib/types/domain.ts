export const REQUEST_STATUSES = [
  "new",
  "contacted",
  "matched",
  "closed",
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const SERVICE_TYPES = [
  "plumbing",
  "electrical",
  "cleaning",
  "carpentry",
  "ac_repair",
  "appliance_repair",
] as const;

export type ServiceType = (typeof SERVICE_TYPES)[number];

export const LANGUAGES = ["English", "Hindi"] as const;

export type RequestLanguage = (typeof LANGUAGES)[number];

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  plumbing: "Plumbing",
  electrical: "Electrical",
  cleaning: "Cleaning",
  carpentry: "Carpentry",
  ac_repair: "AC Repair",
  appliance_repair: "Appliance Repair",
};

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  new: "New",
  contacted: "Contacted",
  matched: "Matched",
  closed: "Closed",
};

export interface StaffProfile {
  id: string;
  auth_user_id: string;
  name: string;
  created_at: string;
}

export interface ServiceRequest {
  id: string;
  name: string;
  phone: string;
  service_type: ServiceType;
  city_area: string;
  preferred_date: string;
  language: RequestLanguage;
  notes: string | null;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
}

export interface Provider {
  id: string;
  name: string;
  service_type: ServiceType;
  created_at: string;
}

export interface AssignmentRecord {
  id: string;
  request_id: string;
  provider_id: string;
  provider_name: string;
  provider_service_type: ServiceType;
  assigned_by: string;
  assigned_by_name: string;
  assigned_at: string;
  ended_at: string | null;
}

export interface StatusEventRecord {
  id: string;
  request_id: string;
  old_status: RequestStatus | null;
  new_status: RequestStatus;
  changed_by: string | null;
  changed_by_name: string | null;
  created_at: string;
}

export interface RequestListItem extends ServiceRequest {
  active_provider_name: string | null;
}

export interface RequestDetailPayload {
  request: ServiceRequest;
  activeAssignment: AssignmentRecord | null;
  assignments: AssignmentRecord[];
  statusEvents: StatusEventRecord[];
  compatibleProviders: Provider[];
}

export interface PaginatedRequestsPayload {
  items: RequestListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
