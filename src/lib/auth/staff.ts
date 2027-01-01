import "server-only";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { StaffProfile } from "@/lib/types/domain";

export type StaffAuthResult =
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
      staffProfile: StaffProfile;
    }
  | {
      ok: false;
      status: 401 | 403;
      code: "UNAUTHENTICATED" | "FORBIDDEN";
      message: string;
    };

/**
 * Verifies the Supabase Auth session and confirms the authenticated user
 * maps to a row in public.staff_profiles.
 */
export async function requireStaffApi(): Promise<StaffAuthResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    };
  }

  const { data: staffProfile, error: profileError } = await supabase
    .from("staff_profiles")
    .select("id, auth_user_id, name, created_at")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (profileError || !staffProfile) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Authenticated user is not authorized as staff.",
    };
  }

  return {
    ok: true,
    supabase,
    staffProfile: staffProfile as StaffProfile,
  };
}

/**
 * Page-level guard for Server Components under /staff/*.
 */
export async function requireStaffPage(): Promise<StaffProfile> {
  const result = await requireStaffApi();
  if (!result.ok) {
    if (result.code === "FORBIDDEN") {
      redirect("/staff/login?error=not_staff");
    }
    redirect("/staff/login");
  }
  return result.staffProfile;
}
