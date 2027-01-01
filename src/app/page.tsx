import Link from "next/link";
import { ArrowRight, ClipboardCheck, ShieldCheck } from "lucide-react";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-4 py-16 sm:px-6">
      <div className="rounded-3xl border border-slate-200/90 bg-white p-8 shadow-sm sm:p-12">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Service Request Intake</span>
        </div>

        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Request a trusted local service provider
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
          Submit your service need in under a minute — no account required. Our
          operations team will review your details, reach out in your preferred
          language, and match you with a suitable provider.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            href="/request"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800"
          >
            <span>Submit a request</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/staff/login"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Staff sign in</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
