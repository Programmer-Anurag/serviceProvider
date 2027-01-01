"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  History,
  Loader2,
  MapPin,
  MessageSquareText,
  Phone,
  PhoneCall,
  Sparkles,
  UserCheck,
  Wrench,
} from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { getNextAllowedStatus } from "@/lib/rules/request-rules";
import {
  REQUEST_STATUSES,
  REQUEST_STATUS_LABELS,
  SERVICE_TYPE_LABELS,
  type RequestDetailPayload,
  type RequestStatus,
} from "@/lib/types/domain";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateOnly(iso: string): string {
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return iso;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const EVENT_NODE_STYLES: Record<
  RequestStatus,
  { ring: string; iconBg: string; iconColor: string; Icon: typeof Sparkles }
> = {
  new: {
    ring: "ring-sky-100",
    iconBg: "bg-sky-50 border-sky-200",
    iconColor: "text-sky-600",
    Icon: Sparkles,
  },
  contacted: {
    ring: "ring-amber-100",
    iconBg: "bg-amber-50 border-amber-200",
    iconColor: "text-amber-600",
    Icon: PhoneCall,
  },
  matched: {
    ring: "ring-indigo-100",
    iconBg: "bg-indigo-50 border-indigo-200",
    iconColor: "text-indigo-600",
    Icon: UserCheck,
  },
  closed: {
    ring: "ring-emerald-100",
    iconBg: "bg-emerald-50 border-emerald-200",
    iconColor: "text-emerald-600",
    Icon: CheckCircle2,
  },
};

function LifecycleStepper({ currentStatus }: { currentStatus: RequestStatus }) {
  const currentIndex = REQUEST_STATUSES.indexOf(currentStatus);

  return (
    <nav aria-label="Request lifecycle progress" className="w-full">
      <ol className="grid grid-cols-4 gap-2 sm:gap-0">
        {REQUEST_STATUSES.map((step, index) => {
          const isCompleted = index < currentIndex || currentStatus === "closed";
          const isCurrent = index === currentIndex && currentStatus !== "closed";
          const isLast = index === REQUEST_STATUSES.length - 1;

          return (
            <li key={step} className="relative flex flex-col items-center">
              {/* Connecting line behind nodes */}
              {!isLast && (
                <div
                  aria-hidden="true"
                  className={`absolute left-1/2 top-4 hidden h-0.5 w-full sm:block ${
                    index < currentIndex ? "bg-emerald-500" : "bg-slate-200"
                  }`}
                />
              )}

              <div
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition ${
                  isCompleted
                    ? "border-emerald-500 bg-emerald-500 text-white shadow-xs"
                    : isCurrent
                      ? "border-indigo-600 bg-white text-indigo-700 ring-4 ring-indigo-100"
                      : "border-slate-200 bg-white text-slate-400"
                }`}
                aria-current={isCurrent ? "step" : undefined}
              >
                {isCompleted ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </div>

              <span
                className={`mt-2 text-center text-xs font-medium ${
                  isCompleted
                    ? "text-emerald-700"
                    : isCurrent
                      ? "text-slate-900"
                      : "text-slate-400"
                }`}
              >
                {REQUEST_STATUS_LABELS[step]}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function StaffRequestDetailClient({
  requestId,
}: {
  requestId: string;
}) {
  const [detail, setDetail] = useState<RequestDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const [selectedProviderId, setSelectedProviderId] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/staff/requests/${requestId}`, {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as
        | { data?: RequestDetailPayload }
        | { error?: { message?: string } }
        | null;

      if (!response.ok) {
        const message =
          payload && "error" in payload
            ? payload.error?.message
            : "Unable to load request details.";
        setError(message ?? "Unable to load request details.");
        return;
      }

      if (payload && "data" in payload && payload.data) {
        setDetail(payload.data);
        setSelectedProviderId(payload.data.activeAssignment?.provider_id ?? "");
      } else {
        setError("Unexpected response format from server.");
      }
    } catch {
      setError("Network error while loading request details.");
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void fetchDetail();
  }, [fetchDetail]);

  async function handleCopyId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }

  async function handleAssignProvider(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setAssignError(null);
    setAssignSuccess(null);

    if (!selectedProviderId) {
      setAssignError("Please choose a provider.");
      return;
    }

    setAssigning(true);
    try {
      const response = await fetch(
        `/api/staff/requests/${requestId}/assignment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider_id: selectedProviderId }),
        }
      );

      const payload = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;

      if (!response.ok) {
        setAssignError(
          payload?.error?.message ?? "Unable to assign provider."
        );
        return;
      }

      setAssignSuccess("Provider assignment saved.");
      await fetchDetail();
    } catch {
      setAssignError("Network error while assigning provider.");
    } finally {
      setAssigning(false);
    }
  }

  async function handleAdvanceStatus() {
    if (!detail) return;
    const nextStatus = getNextAllowedStatus(detail.request.status);
    if (!nextStatus) return;

    setStatusError(null);
    setStatusSuccess(null);
    setUpdatingStatus(true);

    try {
      const response = await fetch(`/api/staff/requests/${requestId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;

      if (!response.ok) {
        setStatusError(payload?.error?.message ?? "Unable to update status.");
        return;
      }

      setStatusSuccess(
        `Status updated to ${REQUEST_STATUS_LABELS[nextStatus]}.`
      );
      await fetchDetail();
    } catch {
      setStatusError("Network error while updating status.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-24 text-center shadow-xs"
      >
        <Loader2
          className="h-7 w-7 animate-spin text-indigo-600"
          aria-hidden="true"
        />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Loading request details...
        </p>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <Link
          href="/staff/requests"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to requests</span>
        </Link>
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/80 px-6 py-14 text-center"
        >
          <AlertCircle className="h-7 w-7 text-red-600" aria-hidden="true" />
          <p className="mt-2.5 text-sm font-medium text-red-900">
            {error ?? "Request not found."}
          </p>
          <button
            type="button"
            onClick={() => void fetchDetail()}
            className="mt-4 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-800 shadow-2xs transition hover:bg-red-50"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const {
    request,
    activeAssignment,
    assignments,
    statusEvents,
    compatibleProviders,
  } = detail;

  const isClosed = request.status === "closed";
  const nextStatus = getNextAllowedStatus(request.status);
  const needsProviderBeforeMatch =
    request.status === "contacted" && !activeAssignment;

  return (
    <div className="space-y-6">
      {/* Top breadcrumb & header card with lifecycle stepper */}
      <div className="space-y-4">
        <Link
          href="/staff/requests"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to requests</span>
        </Link>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                  {request.name}
                </h1>
                <StatusBadge status={request.status} />
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <Wrench className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {SERVICE_TYPE_LABELS[request.service_type]}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {request.city_area}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyId(request.id)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 transition hover:bg-slate-200/80 hover:text-slate-900"
                  title="Copy request ID"
                >
                  <span>ID: {request.id.slice(0, 8)}…</span>
                  {copiedId ? (
                    <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {activeAssignment && (
              <div className="inline-flex items-center gap-2.5 self-start rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2 text-xs">
                <UserCheck
                  className="h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-emerald-900">
                    {activeAssignment.provider_name}
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    Active provider
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 border-t border-slate-100 pt-6">
            <LifecycleStepper currentStatus={request.status} />
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column: Details + Audit Timeline + Assignment History */}
        <div className="space-y-6 lg:col-span-2">
          {/* Submitted details */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              Submitted details
            </h2>

            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                <Phone
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Phone
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    <a
                      href={`tel:${request.phone.replace(/\s+/g, "")}`}
                      className="hover:text-indigo-700 hover:underline"
                    >
                      {request.phone}
                    </a>
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                <Wrench
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Service type
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {SERVICE_TYPE_LABELS[request.service_type]}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    City / Area
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {request.city_area}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                <Calendar
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Preferred date
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {formatDateOnly(request.preferred_date)}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                <Globe
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Preferred language
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {request.language}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                <Clock
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Submitted
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {formatTimestamp(request.created_at)}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4 sm:col-span-2">
                <MessageSquareText
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Customer notes
                  </dt>
                  <dd className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                    {request.notes || (
                      <span className="italic text-slate-400">
                        No notes provided.
                      </span>
                    )}
                  </dd>
                </div>
              </div>
            </dl>
          </section>

          {/* Enhanced Status Audit Timeline */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-slate-900">
                    Status audit timeline
                  </h2>
                  <p className="text-xs text-slate-500">
                    Append-only record of every status change
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {statusEvents.length}{" "}
                {statusEvents.length === 1 ? "event" : "events"}
              </span>
            </div>

            {statusEvents.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-sm text-slate-500">
                No status events recorded yet.
              </p>
            ) : (
              <ol className="relative mt-6 space-y-0">
                {statusEvents.map((event, index) => {
                  const isLast = index === statusEvents.length - 1;
                  const visual = EVENT_NODE_STYLES[event.new_status];
                  const Icon = visual.Icon;

                  return (
                    <li
                      key={event.id}
                      className={`relative flex gap-4 ${isLast ? "" : "pb-6"}`}
                    >
                      {/* Vertical connecting rail */}
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute left-4 top-9 bottom-0 w-px bg-slate-200"
                        />
                      )}

                      {/* Status icon node */}
                      <div
                        className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ring-4 ${visual.iconBg} ${visual.ring} ${visual.iconColor}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>

                      {/* Event content card */}
                      <div
                        className={`flex-1 rounded-xl border p-3.5 transition ${
                          isLast
                            ? "border-slate-300/90 bg-slate-50/80 shadow-2xs"
                            : "border-slate-100 bg-white"
                        }`}
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex flex-wrap items-center gap-2">
                            {event.old_status ? (
                              <>
                                <StatusBadge status={event.old_status} size="xs" />
                                <ArrowRight
                                  className="h-3.5 w-3.5 text-slate-400"
                                  aria-hidden="true"
                                />
                                <StatusBadge status={event.new_status} size="xs" />
                              </>
                            ) : (
                              <>
                                <span className="text-xs font-medium text-slate-600">
                                  Request created
                                </span>
                                <StatusBadge status={event.new_status} size="xs" />
                              </>
                            )}
                          </div>

                          <time
                            dateTime={event.created_at}
                            className="shrink-0 text-[11px] font-medium text-slate-500"
                          >
                            {formatTimestamp(event.created_at)}
                          </time>
                        </div>

                        <p className="mt-2 text-xs text-slate-500">
                          {event.changed_by_name ? (
                            <>
                              Updated by{" "}
                              <span className="font-medium text-slate-700">
                                {event.changed_by_name}
                              </span>
                            </>
                          ) : (
                            "Submitted via public intake form"
                          )}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Enhanced Provider Assignment History Timeline */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <History className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-slate-900">
                    Provider assignment history
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tracks active and previously assigned providers
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {assignments.length}{" "}
                {assignments.length === 1 ? "record" : "records"}
              </span>
            </div>

            {assignments.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-sm text-slate-500">
                No providers have been assigned to this request yet.
              </p>
            ) : (
              <ol className="relative mt-6 space-y-0">
                {assignments.map((assignment, index) => {
                  const isActive = assignment.ended_at === null;
                  const isLast = index === assignments.length - 1;

                  return (
                    <li
                      key={assignment.id}
                      className={`relative flex gap-4 ${isLast ? "" : "pb-5"}`}
                    >
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute left-4 top-9 bottom-0 w-px bg-slate-200"
                        />
                      )}

                      <div
                        className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ring-4 ${
                          isActive
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 ring-emerald-100"
                            : "border-slate-200 bg-slate-50 text-slate-400 ring-slate-50"
                        }`}
                      >
                        <UserCheck className="h-4 w-4" aria-hidden="true" />
                      </div>

                      <div
                        className={`flex-1 rounded-xl border p-4 transition ${
                          isActive
                            ? "border-emerald-200/90 bg-emerald-50/40"
                            : "border-slate-100 bg-slate-50/50"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {assignment.provider_name}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                              isActive
                                ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                                : "bg-slate-100 text-slate-600 ring-slate-200"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isActive ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                              aria-hidden="true"
                            />
                            {isActive ? "Active" : "Reassigned / Ended"}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span>
                            Assigned by{" "}
                            <span className="font-medium text-slate-800">
                              {assignment.assigned_by_name}
                            </span>
                          </span>
                          <span className="text-slate-400">•</span>
                          <time dateTime={assignment.assigned_at}>
                            {formatTimestamp(assignment.assigned_at)}
                          </time>
                        </div>

                        {assignment.ended_at && (
                          <p className="mt-1.5 text-[11px] text-slate-500">
                            Ended on {formatTimestamp(assignment.ended_at)}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        {/* Right column: Sticky action sidebar */}
        <div className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          {/* Status Transition Card */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              Update status
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Advances strictly in sequence: New → Contacted → Matched → Closed.
            </p>

            {statusError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{statusError}</span>
              </div>
            )}

            {statusSuccess && (
              <div
                role="status"
                className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
              >
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{statusSuccess}</span>
              </div>
            )}

            <div className="mt-4">
              {isClosed ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>
                    This request is closed. No further status or assignment
                    changes are permitted.
                  </span>
                </div>
              ) : (
                <>
                  {needsProviderBeforeMatch && (
                    <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      Assign a compatible provider below before moving this
                      request to <strong>Matched</strong>.
                    </p>
                  )}
                  {nextStatus && (
                    <button
                      type="button"
                      onClick={() => void handleAdvanceStatus()}
                      disabled={updatingStatus || needsProviderBeforeMatch}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {updatingStatus ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {updatingStatus
                          ? "Updating..."
                          : `Move to ${REQUEST_STATUS_LABELS[nextStatus]}`}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          </section>

          {/* Provider Assignment Card */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              {activeAssignment ? "Reassign provider" : "Assign provider"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Compatible providers for{" "}
              <span className="font-medium text-slate-700">
                {SERVICE_TYPE_LABELS[request.service_type]}
              </span>
              .
            </p>

            {assignError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{assignError}</span>
              </div>
            )}

            {assignSuccess && (
              <div
                role="status"
                className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
              >
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{assignSuccess}</span>
              </div>
            )}

            {isClosed ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
                Providers cannot be assigned or reassigned on a closed request.
              </p>
            ) : compatibleProviders.length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
                No seeded providers are available for this service type.
              </p>
            ) : (
              <form onSubmit={handleAssignProvider} className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="provider_id"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Select provider
                  </label>
                  <select
                    id="provider_id"
                    value={selectedProviderId}
                    onChange={(e) => setSelectedProviderId(e.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
                  >
                    <option value="">Choose a provider...</option>
                    {compatibleProviders.map((provider) => (
                      <option key={provider.id} value={provider.id}>
                        {provider.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={assigning || !selectedProviderId}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {assigning ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {assigning
                      ? "Saving..."
                      : activeAssignment
                        ? "Reassign provider"
                        : "Assign provider"}
                  </span>
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
