"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  MapPin,
  Search,
  SlidersHorizontal,
  UserCheck,
} from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import {
  REQUEST_STATUSES,
  REQUEST_STATUS_LABELS,
  SERVICE_TYPES,
  SERVICE_TYPE_LABELS,
  type PaginatedRequestsPayload,
} from "@/lib/types/domain";

const PAGE_SIZE = 10;

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function StaffRequestsClient() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [serviceType, setServiceType] = useState("");
  const [cityArea, setCityArea] = useState("");
  const [page, setPage] = useState(1);

  const [appliedFilters, setAppliedFilters] = useState({
    search: "",
    status: "",
    serviceType: "",
    cityArea: "",
  });

  const [data, setData] = useState<PaginatedRequestsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("page_size", String(PAGE_SIZE));
      if (appliedFilters.search) params.set("search", appliedFilters.search);
      if (appliedFilters.status) params.set("status", appliedFilters.status);
      if (appliedFilters.serviceType) {
        params.set("service_type", appliedFilters.serviceType);
      }
      if (appliedFilters.cityArea) {
        params.set("city_area", appliedFilters.cityArea);
      }

      const response = await fetch(`/api/staff/requests?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as
        | { data?: PaginatedRequestsPayload }
        | { error?: { message?: string } }
        | null;

      if (!response.ok) {
        const message =
          payload && "error" in payload
            ? payload.error?.message
            : "Unable to load requests.";
        setError(message ?? "Unable to load requests.");
        return;
      }

      if (payload && "data" in payload && payload.data) {
        setData(payload.data);
      } else {
        setError("Unexpected response format from server.");
      }
    } catch {
      setError("Network error while loading requests. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page]);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);

  function handleFilterSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({
      search: search.trim(),
      status,
      serviceType,
      cityArea: cityArea.trim(),
    });
  }

  function handleResetFilters() {
    setSearch("");
    setStatus("");
    setServiceType("");
    setCityArea("");
    setPage(1);
    setAppliedFilters({
      search: "",
      status: "",
      serviceType: "",
      cityArea: "",
    });
  }

  const hasActiveFilters = Boolean(
    appliedFilters.search ||
      appliedFilters.status ||
      appliedFilters.serviceType ||
      appliedFilters.cityArea
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Service requests
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Search, filter, and open requests to assign providers and manage their
          status timeline.
        </p>
      </div>

      <form
        onSubmit={handleFilterSubmit}
        className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-500">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Search &amp; filters</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-search"
              className="block text-xs font-medium text-slate-700"
            >
              Search
            </label>
            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="filter-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, phone, or area"
                className="block w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="filter-status"
              className="block text-xs font-medium text-slate-700"
            >
              Status
            </label>
            <select
              id="filter-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
            >
              <option value="">All statuses</option>
              {REQUEST_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {REQUEST_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-service"
              className="block text-xs font-medium text-slate-700"
            >
              Service type
            </label>
            <select
              id="filter-service"
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
            >
              <option value="">All services</option>
              {SERVICE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {SERVICE_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-city"
              className="block text-xs font-medium text-slate-700"
            >
              City / Area
            </label>
            <input
              id="filter-city"
              type="text"
              value={cityArea}
              onChange={(e) => setCityArea(e.target.value)}
              placeholder="e.g. Indiranagar"
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50"
            >
              Clear filters
            </button>
          )}
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-slate-800"
          >
            Apply filters
          </button>
        </div>
      </form>

      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-20 text-center shadow-xs"
        >
          <Loader2
            className="h-7 w-7 animate-spin text-indigo-600"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Loading requests...
          </p>
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/80 px-6 py-14 text-center"
        >
          <AlertCircle className="h-7 w-7 text-red-600" aria-hidden="true" />
          <p className="mt-2.5 text-sm font-medium text-red-900">{error}</p>
          <button
            type="button"
            onClick={() => void fetchRequests()}
            className="mt-4 rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-800 shadow-2xs transition hover:bg-red-50"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && data && data.items.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-20 text-center shadow-xs">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Inbox className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-sm font-semibold text-slate-900">
            No requests found
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {hasActiveFilters
              ? "Try adjusting or clearing your search filters."
              : "Submitted customer service requests will appear here."}
          </p>
        </div>
      )}

      {!loading && !error && data && data.items.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          {/* Mobile card layout */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {data.items.map((item) => (
              <li key={item.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500">{item.phone}</p>
                  </div>
                  <StatusBadge status={item.status} size="xs" />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                    {SERVICE_TYPE_LABELS[item.service_type]}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {item.city_area}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {item.preferred_date}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <UserCheck
                      className={`h-3.5 w-3.5 ${
                        item.active_provider_name
                          ? "text-emerald-600"
                          : "text-slate-300"
                      }`}
                      aria-hidden="true"
                    />
                    {item.active_provider_name ?? (
                      <span className="text-slate-400">Unassigned</span>
                    )}
                  </span>

                  <Link
                    href={`/staff/requests/${item.id}`}
                    className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:text-indigo-900"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop table layout */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Customer
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Service
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    City / Area
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Preferred date
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Assigned provider
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Submitted
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((item) => (
                  <tr
                    key={item.id}
                    className="group transition hover:bg-slate-50/80"
                  >
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <div className="font-medium text-slate-900">
                        {item.name}
                      </div>
                      <div className="text-xs text-slate-500">{item.phone}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {SERVICE_TYPE_LABELS[item.service_type]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                      {item.city_area}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                      {item.preferred_date}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <StatusBadge status={item.status} size="xs" />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                      {item.active_provider_name ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                            aria-hidden="true"
                          />
                          {item.active_provider_name}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                      {formatDate(item.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <Link
                        href={`/staff/requests/${item.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                      >
                        <span>View</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 py-3 text-xs sm:flex-row">
            <p className="text-slate-600">
              Page <span className="font-semibold text-slate-900">{data.page}</span>{" "}
              of{" "}
              <span className="font-semibold text-slate-900">
                {data.totalPages}
              </span>{" "}
              · {data.total} {data.total === 1 ? "request" : "requests"}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={data.page <= 1}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setPage((p) => Math.min(data.totalPages, p + 1))
                }
                disabled={data.page >= data.totalPages}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
