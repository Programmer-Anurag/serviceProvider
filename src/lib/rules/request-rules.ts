import type {
  AssignmentRecord,
  Provider,
  RequestStatus,
  ServiceRequest,
} from "@/lib/types/domain";

export const ALLOWED_NEXT_STATUS: Record<RequestStatus, RequestStatus | null> = {
  new: "contacted",
  contacted: "matched",
  matched: "closed",
  closed: null,
};

export interface RuleResult {
  allowed: boolean;
  code?:
    | "REQUEST_CLOSED"
    | "INVALID_STATUS_TRANSITION"
    | "ACTIVE_ASSIGNMENT_REQUIRED"
    | "SERVICE_TYPE_MISMATCH";
  reason?: string;
}

export function getNextAllowedStatus(
  currentStatus: RequestStatus
): RequestStatus | null {
  return ALLOWED_NEXT_STATUS[currentStatus];
}

export function canTransitionStatus(params: {
  currentStatus: RequestStatus;
  targetStatus: RequestStatus;
  hasActiveAssignment: boolean;
}): RuleResult {
  const { currentStatus, targetStatus, hasActiveAssignment } = params;

  if (currentStatus === "closed") {
    return {
      allowed: false,
      code: "REQUEST_CLOSED",
      reason: "Closed requests cannot be reopened or changed.",
    };
  }

  const expectedNext = ALLOWED_NEXT_STATUS[currentStatus];
  if (targetStatus !== expectedNext) {
    return {
      allowed: false,
      code: "INVALID_STATUS_TRANSITION",
      reason: `Cannot transition from "${currentStatus}" to "${targetStatus}". Allowed next status is "${expectedNext}".`,
    };
  }

  if (
    currentStatus === "contacted" &&
    targetStatus === "matched" &&
    !hasActiveAssignment
  ) {
    return {
      allowed: false,
      code: "ACTIVE_ASSIGNMENT_REQUIRED",
      reason:
        "Assign a compatible provider before moving this request to matched.",
    };
  }

  return { allowed: true };
}

export function canAssignProvider(params: {
  request: Pick<ServiceRequest, "status" | "service_type">;
  provider: Pick<Provider, "service_type">;
}): RuleResult {
  const { request, provider } = params;

  if (request.status === "closed") {
    return {
      allowed: false,
      code: "REQUEST_CLOSED",
      reason: "Providers cannot be assigned or reassigned on a closed request.",
    };
  }

  if (provider.service_type !== request.service_type) {
    return {
      allowed: false,
      code: "SERVICE_TYPE_MISMATCH",
      reason: `Provider service type ("${provider.service_type}") does not match request service type ("${request.service_type}").`,
    };
  }

  return { allowed: true };
}

/**
 * Pure reference helper demonstrating reassignment history semantics:
 * ends any currently active assignment and appends the new active assignment.
 */
export function applyProviderReassignment(params: {
  existingAssignments: AssignmentRecord[];
  newAssignment: AssignmentRecord;
  endedAt: string;
}): AssignmentRecord[] {
  const { existingAssignments, newAssignment, endedAt } = params;

  const updatedHistory = existingAssignments.map((assignment) =>
    assignment.ended_at === null
      ? { ...assignment, ended_at: endedAt }
      : assignment
  );

  return [...updatedHistory, { ...newAssignment, ended_at: null }];
}
