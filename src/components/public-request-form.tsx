"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, AlertCircle } from "lucide-react";
import {
  LANGUAGES,
  SERVICE_TYPES,
  SERVICE_TYPE_LABELS,
} from "@/lib/types/domain";
import {
  publicRequestSchema,
  type PublicRequestInput,
} from "@/lib/validation/schemas";

export function PublicRequestForm() {
  const router = useRouter();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PublicRequestInput>({
    resolver: zodResolver(publicRequestSchema),
    defaultValues: {
      name: "",
      phone: "",
      service_type: "plumbing",
      city_area: "",
      preferred_date: "",
      language: "English",
      notes: "",
    },
  });

  async function onSubmit(values: PublicRequestInput) {
    setSubmitError(null);

    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const payload = (await response.json().catch(() => null)) as
        | { data?: { id?: string } }
        | {
            error?: {
              message?: string;
              fieldErrors?: Record<string, string[]>;
            };
          }
        | null;

      if (!response.ok) {
        const errObj =
          payload && "error" in payload ? payload.error : undefined;

        if (errObj?.fieldErrors) {
          for (const [field, messages] of Object.entries(errObj.fieldErrors)) {
            if (messages[0] && field in values) {
              setError(field as keyof PublicRequestInput, {
                type: "server",
                message: messages[0],
              });
            }
          }
        }

        setSubmitError(
          errObj?.message ??
            "Could not submit your request. Please check your details and try again."
        );
        return;
      }

      const createdId =
        payload && "data" in payload ? payload.data?.id : undefined;

      if (!createdId) {
        setSubmitError(
          "Your request may have been saved, but no confirmation ID was returned. Please try again or contact support."
        );
        return;
      }

      router.push(`/request/success?id=${encodeURIComponent(createdId)}`);
    } catch {
      setSubmitError(
        "A network error occurred while submitting your request. Your entries are still here — please try again."
      );
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8"
    >
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium text-slate-800"
          >
            Full name <span className="text-red-600">*</span>
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "name-error" : undefined}
            {...register("name")}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            placeholder="e.g. Priya Sharma"
          />
          {errors.name && (
            <p id="name-error" className="mt-1.5 text-xs text-red-600">
              {errors.name.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="phone"
            className="block text-sm font-medium text-slate-800"
          >
            Phone number <span className="text-red-600">*</span>
          </label>
          <input
            id="phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "phone-error" : undefined}
            {...register("phone")}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            placeholder="e.g. +91 98765 43210"
          />
          {errors.phone && (
            <p id="phone-error" className="mt-1.5 text-xs text-red-600">
              {errors.phone.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="service_type"
            className="block text-sm font-medium text-slate-800"
          >
            Service type <span className="text-red-600">*</span>
          </label>
          <select
            id="service_type"
            aria-invalid={Boolean(errors.service_type)}
            aria-describedby={
              errors.service_type ? "service_type-error" : undefined
            }
            {...register("service_type")}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          >
            {SERVICE_TYPES.map((service) => (
              <option key={service} value={service}>
                {SERVICE_TYPE_LABELS[service]}
              </option>
            ))}
          </select>
          {errors.service_type && (
            <p id="service_type-error" className="mt-1.5 text-xs text-red-600">
              {errors.service_type.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="city_area"
            className="block text-sm font-medium text-slate-800"
          >
            City / Area <span className="text-red-600">*</span>
          </label>
          <input
            id="city_area"
            type="text"
            aria-invalid={Boolean(errors.city_area)}
            aria-describedby={errors.city_area ? "city_area-error" : undefined}
            {...register("city_area")}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            placeholder="e.g. Indiranagar, Bengaluru"
          />
          {errors.city_area && (
            <p id="city_area-error" className="mt-1.5 text-xs text-red-600">
              {errors.city_area.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="preferred_date"
            className="block text-sm font-medium text-slate-800"
          >
            Preferred date <span className="text-red-600">*</span>
          </label>
          <input
            id="preferred_date"
            type="date"
            aria-invalid={Boolean(errors.preferred_date)}
            aria-describedby={
              errors.preferred_date ? "preferred_date-error" : undefined
            }
            {...register("preferred_date")}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          />
          {errors.preferred_date && (
            <p
              id="preferred_date-error"
              className="mt-1.5 text-xs text-red-600"
            >
              {errors.preferred_date.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="language"
            className="block text-sm font-medium text-slate-800"
          >
            Preferred language <span className="text-red-600">*</span>
          </label>
          <select
            id="language"
            aria-invalid={Boolean(errors.language)}
            aria-describedby={errors.language ? "language-error" : undefined}
            {...register("language")}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
          {errors.language && (
            <p id="language-error" className="mt-1.5 text-xs text-red-600">
              {errors.language.message}
            </p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="notes"
          className="block text-sm font-medium text-slate-800"
        >
          Additional notes <span className="text-slate-400">(optional)</span>
        </label>
        <textarea
          id="notes"
          rows={4}
          aria-invalid={Boolean(errors.notes)}
          aria-describedby={errors.notes ? "notes-error" : undefined}
          {...register("notes")}
          className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          placeholder="Briefly describe the issue, landmarks, or convenient time window."
        />
        {errors.notes && (
          <p id="notes-error" className="mt-1.5 text-xs text-red-600">
            {errors.notes.message}
          </p>
        )}
      </div>

      <div className="flex items-center justify-end pt-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {isSubmitting && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          <span>{isSubmitting ? "Submitting..." : "Submit request"}</span>
        </button>
      </div>
    </form>
  );
}
