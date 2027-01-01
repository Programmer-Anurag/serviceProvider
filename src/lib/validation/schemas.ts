import { z } from "zod";
import {
  LANGUAGES,
  REQUEST_STATUSES,
  SERVICE_TYPES,
} from "@/lib/types/domain";

function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parts = value.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (!year || !month || !day) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Accepts practical phone formats (digits with optional leading +, spaces, hyphens, parentheses)
 * as long as the normalized digit count is between 7 and 15 digits.
 */
const phoneSchema = z
  .string()
  .trim()
  .min(7, "Please enter a valid phone number.")
  .max(25, "Phone number is too long.")
  .refine(
    (val) => {
      if (!/^[+\d(][\d\s().-]*$/.test(val)) {
        return false;
      }
      const digits = val.replace(/\D/g, "");
      return digits.length >= 7 && digits.length <= 15;
    },
    { message: "Please enter a valid phone number (7–15 digits)." }
  );

export const publicRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required.")
    .max(120, "Name must be 120 characters or fewer."),
  phone: phoneSchema,
  service_type: z.enum(SERVICE_TYPES, {
    errorMap: () => ({ message: "Please select a valid service type." }),
  }),
  city_area: z
    .string()
    .trim()
    .min(1, "City or area is required.")
    .max(120, "City or area must be 120 characters or fewer."),
  preferred_date: z
    .string()
    .trim()
    .refine(isValidCalendarDate, {
      message: "Please enter a valid date (YYYY-MM-DD).",
    }),
  language: z.enum(LANGUAGES, {
    errorMap: () => ({ message: "Please select English or Hindi." }),
  }),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes must be 1000 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

export type PublicRequestInput = z.infer<typeof publicRequestSchema>;

export const staffLoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export type StaffLoginInput = z.infer<typeof staffLoginSchema>;

export const updateStatusSchema = z.object({
  status: z.enum(REQUEST_STATUSES, {
    errorMap: () => ({ message: "Invalid target status." }),
  }),
});

export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;

export const assignProviderSchema = z.object({
  provider_id: z.string().uuid("Please select a valid provider."),
});

export type AssignProviderInput = z.infer<typeof assignProviderSchema>;

export const requestListQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(""),
  status: z.enum(REQUEST_STATUSES).optional(),
  service_type: z.enum(SERVICE_TYPES).optional(),
  city_area: z.string().trim().max(120).optional().default(""),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(50).default(10),
});

export type RequestListQuery = z.infer<typeof requestListQuerySchema>;

export const uuidParamSchema = z.string().uuid("Invalid request ID.");
