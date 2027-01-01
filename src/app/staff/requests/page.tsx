import { StaffHeader } from "@/components/staff-header";
import { StaffRequestsClient } from "@/components/staff-requests-client";
import { requireStaffPage } from "@/lib/auth/staff";

export const dynamic = "force-dynamic";

export default async function StaffRequestsPage() {
  const staffProfile = await requireStaffPage();

  return (
    <div className="min-h-screen bg-slate-50">
      <StaffHeader staffName={staffProfile.name} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <StaffRequestsClient />
      </main>
    </div>
  );
}
