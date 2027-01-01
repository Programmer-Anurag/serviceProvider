import { redirect } from "next/navigation";
import { requireStaffPage } from "@/lib/auth/staff";

export const dynamic = "force-dynamic";

export default async function StaffDashboardPage() {
  await requireStaffPage();
  redirect("/staff/requests");
}
