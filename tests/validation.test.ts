import { describe, expect, it } from "vitest";
import { publicRequestSchema } from "@/lib/validation/schemas";

const validPayload = {
  name: "  Priya Sharma  ",
  phone: "+91 98765 43210",
  service_type: "plumbing",
  city_area: "Indiranagar, Bengaluru",
  preferred_date: "2027-02-15",
  language: "English",
  notes: "Kitchen sink leak near the main valve.",
};

describe("publicRequestSchema", () => {
  it("accepts a valid request payload and trims text fields", () => {
    const parsed = publicRequestSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Priya Sharma");
    }
  });

  it("accepts Hindi as a valid language and allows empty notes", () => {
    const parsed = publicRequestSchema.safeParse({
      ...validPayload,
      language: "Hindi",
      notes: "",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects unsupported languages and malformed dates", () => {
    expect(
      publicRequestSchema.safeParse({
        ...validPayload,
        language: "Spanish",
      }).success
    ).toBe(false);

    expect(
      publicRequestSchema.safeParse({
        ...validPayload,
        preferred_date: "2027-02-30",
      }).success
    ).toBe(false);
  });

  it("accepts practical phone formats and rejects invalid phone input", () => {
    expect(
      publicRequestSchema.safeParse({
        ...validPayload,
        phone: "9876543210",
      }).success
    ).toBe(true);

    expect(
      publicRequestSchema.safeParse({
        ...validPayload,
        phone: "(555) 123-4567",
      }).success
    ).toBe(true);

    expect(
      publicRequestSchema.safeParse({
        ...validPayload,
        phone: "123",
      }).success
    ).toBe(false);

    expect(
      publicRequestSchema.safeParse({
        ...validPayload,
        phone: "abc-def-ghij",
      }).success
    ).toBe(false);
  });

  it("rejects unknown service types", () => {
    expect(
      publicRequestSchema.safeParse({
        ...validPayload,
        service_type: "roofing",
      }).success
    ).toBe(false);
  });
});
