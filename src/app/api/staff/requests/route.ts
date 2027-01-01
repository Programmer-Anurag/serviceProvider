import { NextRequest } from "next/server";
import { jsonError, jsonOk, jsonValidationError } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/staff";
import { listStaffRequests } from "@/lib/services/requests-service";
import { requestListQuerySchema } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const auth = await requireStaffApi();
  if (!auth.ok) {
    return jsonError(auth.status, auth.code, auth.message);
  }

  const params = request.nextUrl.searchParams;
  const parsed = requestListQuerySchema.safeParse({
    search: params.get("search") ?? undefined,
    status: params.get("status") || undefined,
    service_type: params.get("service_type") || undefined,
    city_area: params.get("city_area") ?? undefined,
    page: params.get("page") ?? undefined,
    page_size: params.get("page_size") ?? undefined,
  });

  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  try {
    const result = await listStaffRequests(auth.supabase, parsed.data);
    return jsonOk(result);
  } catch (err) {
    console.error("Failed to list staff requests:", err);
    return jsonError(
      500,
      "INTERNAL_ERROR",
      "Unable to load requests right now."
    );
  }
}
