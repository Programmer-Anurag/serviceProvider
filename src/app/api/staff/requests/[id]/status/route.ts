import { NextRequest } from "next/server";
import { jsonError, jsonOk, jsonValidationError } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/staff";
import { canTransitionStatus } from "@/lib/rules/request-rules";
import type { RequestStatus } from "@/lib/types/domain";
import { updateStatusSchema, uuidParamSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffApi();
  if (!auth.ok) {
    return jsonError(auth.status, auth.code, auth.message);
  }

  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return jsonError(400, "INVALID_ID", "Invalid request ID.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsedBody = updateStatusSchema.safeParse(body);
  if (!parsedBody.success) {
    return jsonValidationError(parsedBody.error);
  }

  try {
    // Pre-check current state and active assignment from the database (never trust client state)
    const { data: currentRequest, error: reqError } = await auth.supabase
      .from("requests")
      .select("id, status")
      .eq("id", parsedId.data)
      .maybeSingle();

    if (reqError) {
      throw reqError;
    }
    if (!currentRequest) {
      return jsonError(404, "NOT_FOUND", "Request not found.");
    }

    const { data: activeAssignment, error: assignError } = await auth.supabase
      .from("assignments")
      .select("id")
      .eq("request_id", parsedId.data)
      .is("ended_at", null)
      .maybeSingle();

    if (assignError) {
      throw assignError;
    }

    const check = canTransitionStatus({
      currentStatus: currentRequest.status as RequestStatus,
      targetStatus: parsedBody.data.status,
      hasActiveAssignment: Boolean(activeAssignment),
    });

    if (!check.allowed) {
      return jsonError(
        409,
        check.code ?? "INVALID_STATUS_TRANSITION",
        check.reason ?? "Status transition is not allowed."
      );
    }

    // Perform atomic status update + status_events insert inside Postgres transaction
    const { data, error } = await auth.supabase.rpc(
      "transition_request_status",
      {
        p_request_id: parsedId.data,
        p_target_status: parsedBody.data.status,
        p_changed_by: auth.staffProfile.id,
      }
    );

    if (error) {
      if (error.message.includes("REQUEST_NOT_FOUND")) {
        return jsonError(404, "NOT_FOUND", "Request not found.");
      }
      if (error.message.includes("REQUEST_CLOSED")) {
        return jsonError(
          409,
          "REQUEST_CLOSED",
          "Closed requests cannot be reopened or changed."
        );
      }
      if (error.message.includes("ACTIVE_ASSIGNMENT_REQUIRED")) {
        return jsonError(
          409,
          "ACTIVE_ASSIGNMENT_REQUIRED",
          "Assign a compatible provider before moving this request to matched."
        );
      }
      if (error.message.includes("INVALID_STATUS_TRANSITION")) {
        return jsonError(
          409,
          "INVALID_STATUS_TRANSITION",
          "That status transition is not allowed from the current status."
        );
      }
      throw error;
    }

    const row = Array.isArray(data) ? data[0] : data;
    return jsonOk(row);
  } catch (err) {
    console.error("Failed to transition request status:", err);
    return jsonError(
      500,
      "INTERNAL_ERROR",
      "Unable to update status right now."
    );
  }
}
