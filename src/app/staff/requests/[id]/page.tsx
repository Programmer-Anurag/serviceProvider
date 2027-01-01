import { StaffHeader } from "@/components/staff-header";
import { StaffRequestDetailClient } from "@/components/staff-request-detail-client";
import { requireStaffPage } from "@/lib/auth/staff";

export const dynamic = "force-dynamic";

export default async function StaffRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const staffProfile = await requireStaffPage();
  const { id } = await params;

  return (
    <div className="min-h-screen bg-slate-50">
      <StaffHeader staffName={staffProfile.name} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <StaffRequestDetailClient requestId={id} />
      </main>
    </div>
  );
}
