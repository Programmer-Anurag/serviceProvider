import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { CopyRequestId } from "@/components/copy-request-id";
import { uuidParamSchema } from "@/lib/validation/schemas";

export default async function RequestSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const parsedId = params.id ? uuidParamSchema.safeParse(params.id) : null;
  const requestId = parsedId?.success ? parsedId.data : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-sm sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </div>

        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">
          Request received
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Thank you for submitting your request. Our operations team will review
          it and reach out in your preferred language.
        </p>

        {requestId ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/80 px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Confirmation Request ID
            </p>
            <p className="mt-1.5 break-all font-mono text-sm font-semibold text-slate-900">
              {requestId}
            </p>
            <CopyRequestId requestId={requestId} />
          </div>
        ) : (
          <p className="mt-6 text-xs text-slate-500">
            Save the confirmation ID returned after submitting your form.
          </p>
        )}

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/request"
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800"
          >
            Submit another request
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
