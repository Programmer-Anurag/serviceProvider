import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PublicRequestForm } from "@/components/public-request-form";

export default function PublicRequestPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to home</span>
      </Link>

      <div className="mt-4 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Submit a service request
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          No account is needed. Share your details below and we will provide a
          request ID upon confirmation.
        </p>
      </div>

      <PublicRequestForm />
    </main>
  );
}
