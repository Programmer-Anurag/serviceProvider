import { describe, expect, it } from "vitest";
import {
  applyProviderReassignment,
  canAssignProvider,
  canTransitionStatus,
  getNextAllowedStatus,
} from "@/lib/rules/request-rules";
import type { AssignmentRecord } from "@/lib/types/domain";

describe("status transition rules", () => {
  it("returns the sequential next allowed status for each state", () => {
    expect(getNextAllowedStatus("new")).toBe("contacted");
    expect(getNextAllowedStatus("contacted")).toBe("matched");
    expect(getNextAllowedStatus("matched")).toBe("closed");
    expect(getNextAllowedStatus("closed")).toBeNull();
  });

  it("allows new -> contacted", () => {
    const result = canTransitionStatus({
      currentStatus: "new",
      targetStatus: "contacted",
      hasActiveAssignment: false,
    });
    expect(result.allowed).toBe(true);
  });

  it("rejects skipped transition new -> matched", () => {
    const result = canTransitionStatus({
      currentStatus: "new",
      targetStatus: "matched",
      hasActiveAssignment: true,
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("INVALID_STATUS_TRANSITION");
  });

  it("allows contacted -> matched only when an active assignment exists", () => {
    const withoutAssignment = canTransitionStatus({
      currentStatus: "contacted",
      targetStatus: "matched",
      hasActiveAssignment: false,
    });
    expect(withoutAssignment.allowed).toBe(false);
    expect(withoutAssignment.code).toBe("ACTIVE_ASSIGNMENT_REQUIRED");

    const withAssignment = canTransitionStatus({
      currentStatus: "contacted",
      targetStatus: "matched",
      hasActiveAssignment: true,
    });
    expect(withAssignment.allowed).toBe(true);
  });

  it("allows matched -> closed", () => {
    const result = canTransitionStatus({
      currentStatus: "matched",
      targetStatus: "closed",
      hasActiveAssignment: true,
    });
    expect(result.allowed).toBe(true);
  });

  it("rejects any transition from closed", () => {
    for (const target of ["new", "contacted", "matched", "closed"] as const) {
      const result = canTransitionStatus({
        currentStatus: "closed",
        targetStatus: target,
        hasActiveAssignment: true,
      });
      expect(result.allowed).toBe(false);
      expect(result.code).toBe("REQUEST_CLOSED");
    }
  });

  it("rejects backward and repeated transitions", () => {
    expect(
      canTransitionStatus({
        currentStatus: "contacted",
        targetStatus: "new",
        hasActiveAssignment: false,
      }).allowed
    ).toBe(false);

    expect(
      canTransitionStatus({
        currentStatus: "matched",
        targetStatus: "matched",
        hasActiveAssignment: true,
      }).allowed
    ).toBe(false);
  });
});

describe("provider assignment rules", () => {
  it("succeeds when provider service type matches request service type", () => {
    const result = canAssignProvider({
      request: { status: "contacted", service_type: "plumbing" },
      provider: { service_type: "plumbing" },
    });
    expect(result.allowed).toBe(true);
  });

  it("fails when provider service type does not match request service type", () => {
    const result = canAssignProvider({
      request: { status: "contacted", service_type: "plumbing" },
      provider: { service_type: "electrical" },
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("SERVICE_TYPE_MISMATCH");
  });

  it("fails when assigning or reassigning on a closed request", () => {
    const result = canAssignProvider({
      request: { status: "closed", service_type: "plumbing" },
      provider: { service_type: "plumbing" },
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("REQUEST_CLOSED");
  });

  it("preserves prior assignment history and leaves exactly one active assignment on reassignment", () => {
    const firstAssignment: AssignmentRecord = {
      id: "11111111-1111-4111-8111-111111111111",
      request_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      provider_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      provider_name: "Sharma Plumbing Services",
      provider_service_type: "plumbing",
      assigned_by: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      assigned_by_name: "Ops Lead",
      assigned_at: "2025-01-01T10:00:00.000Z",
      ended_at: null,
    };

    const secondAssignment: AssignmentRecord = {
      id: "22222222-2222-4222-8222-222222222222",
      request_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      provider_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      provider_name: "AquaFix Plumbers",
      provider_service_type: "plumbing",
      assigned_by: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      assigned_by_name: "Ops Lead",
      assigned_at: "2025-01-01T11:00:00.000Z",
      ended_at: null,
    };

    const history = applyProviderReassignment({
      existingAssignments: [firstAssignment],
      newAssignment: secondAssignment,
      endedAt: "2025-01-01T11:00:00.000Z",
    });

    expect(history).toHaveLength(2);
    expect(history[0]?.id).toBe(firstAssignment.id);
    expect(history[0]?.ended_at).toBe("2025-01-01T11:00:00.000Z");

    const active = history.filter((item) => item.ended_at === null);
    expect(active).toHaveLength(1);
    expect(active[0]?.id).toBe(secondAssignment.id);
  });
});
