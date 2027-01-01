import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/staff";
import { getStaffRequestDetail } from "@/lib/services/requests-service";
import { uuidParamSchema } from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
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

  try {
    const detail = await getStaffRequestDetail(auth.supabase, parsedId.data);
    if (!detail) {
      return jsonError(404, "NOT_FOUND", "Request not found.");
    }
    return jsonOk(detail);
  } catch (err) {
    console.error("Failed to fetch request detail:", err);
    return jsonError(
      500,
      "INTERNAL_ERROR",
      "Unable to load request details right now."
    );
  }
}
