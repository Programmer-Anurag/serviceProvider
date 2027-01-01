import { NextRequest } from "next/server";
import { jsonError, jsonOk, jsonValidationError } from "@/lib/api/http";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { publicRequestSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsed = publicRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin.rpc("create_public_request", {
      p_name: parsed.data.name,
      p_phone: parsed.data.phone,
      p_service_type: parsed.data.service_type,
      p_city_area: parsed.data.city_area,
      p_preferred_date: parsed.data.preferred_date,
      p_language: parsed.data.language,
      p_notes: parsed.data.notes ? parsed.data.notes : null,
    });

    if (error || !data) {
      console.error("Failed to create public request:", error);
      return jsonError(
        500,
        "CREATE_FAILED",
        "Unable to submit your request right now. Please try again."
      );
    }

    return jsonOk({ id: data as string }, 201);
  } catch (err) {
    console.error("Unexpected error creating public request:", err);
    return jsonError(
      500,
      "INTERNAL_ERROR",
      "An unexpected server error occurred. Please try again."
    );
  }
}
