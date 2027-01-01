import { NextRequest } from "next/server";
import { jsonError, jsonOk, jsonValidationError } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/staff";
import { canAssignProvider } from "@/lib/rules/request-rules";
import type { RequestStatus, ServiceType } from "@/lib/types/domain";
import { assignProviderSchema, uuidParamSchema } from "@/lib/validation/schemas";

export async function POST(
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

  const parsedBody = assignProviderSchema.safeParse(body);
  if (!parsedBody.success) {
    return jsonValidationError(parsedBody.error);
  }

  try {
    const [requestRes, providerRes] = await Promise.all([
      auth.supabase
        .from("requests")
        .select("id, status, service_type")
        .eq("id", parsedId.data)
        .maybeSingle(),
      auth.supabase
        .from("providers")
        .select("id, name, service_type")
        .eq("id", parsedBody.data.provider_id)
        .maybeSingle(),
    ]);

    if (requestRes.error) {
      throw requestRes.error;
    }
    if (providerRes.error) {
      throw providerRes.error;
    }

    if (!requestRes.data) {
      return jsonError(404, "NOT_FOUND", "Request not found.");
    }
    if (!providerRes.data) {
      return jsonError(404, "PROVIDER_NOT_FOUND", "Provider not found.");
    }

    const check = canAssignProvider({
      request: {
        status: requestRes.data.status as RequestStatus,
        service_type: requestRes.data.service_type as ServiceType,
      },
      provider: {
        service_type: providerRes.data.service_type as ServiceType,
      },
    });

    if (!check.allowed) {
      return jsonError(
        409,
        check.code ?? "ASSIGNMENT_NOT_ALLOWED",
        check.reason ?? "Provider cannot be assigned to this request."
      );
    }

    // Perform atomic reassignment inside Postgres transaction
    const { data, error } = await auth.supabase.rpc(
      "assign_request_provider",
      {
        p_request_id: parsedId.data,
        p_provider_id: parsedBody.data.provider_id,
        p_assigned_by: auth.staffProfile.id,
      }
    );

    if (error) {
      if (error.message.includes("REQUEST_NOT_FOUND")) {
        return jsonError(404, "NOT_FOUND", "Request not found.");
      }
      if (error.message.includes("PROVIDER_NOT_FOUND")) {
        return jsonError(404, "PROVIDER_NOT_FOUND", "Provider not found.");
      }
      if (error.message.includes("REQUEST_CLOSED")) {
        return jsonError(
          409,
          "REQUEST_CLOSED",
          "Providers cannot be assigned or reassigned on a closed request."
        );
      }
      if (error.message.includes("SERVICE_TYPE_MISMATCH")) {
        return jsonError(
          409,
          "SERVICE_TYPE_MISMATCH",
          "Selected provider does not match the request service type."
        );
      }
      throw error;
    }

    const row = Array.isArray(data) ? data[0] : data;
    return jsonOk(row, 201);
  } catch (err) {
    console.error("Failed to assign provider:", err);
    return jsonError(
      500,
      "INTERNAL_ERROR",
      "Unable to assign provider right now."
    );
  }
}
