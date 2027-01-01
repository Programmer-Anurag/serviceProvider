import Link from "next/link";
import { Suspense } from "react";
import { StaffLoginForm } from "@/components/staff-login-form";

export default function StaffLoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-16 sm:px-6">
      <div className="mb-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Ops Console
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Staff sign in
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Access is restricted to authorized operations staff.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading sign-in form...
          </div>
        }
      >
        <StaffLoginForm />
      </Suspense>

      <p className="mt-6 text-center text-xs text-slate-500">
        Need to submit a service request?{" "}
        <Link
          href="/request"
          className="font-medium text-slate-700 underline hover:text-slate-900"
        >
          Go to public form
        </Link>
      </p>
    </main>
  );
}
