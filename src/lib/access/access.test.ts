import { describe, expect, it } from "vitest";
import { isAccessStatus, requestErrorKey, STATUS_TONE } from "./status";

describe("isAccessStatus", () => {
  it("accepts the four states only", () => {
    for (const s of ["pending", "approved", "rejected", "revoked"]) expect(isAccessStatus(s)).toBe(true);
    for (const s of ["", "Approved", "expired", null, undefined, 1]) expect(isAccessStatus(s)).toBe(false);
  });

  it("has a badge tone for every state", () => {
    expect(Object.keys(STATUS_TONE).sort()).toEqual(["approved", "pending", "rejected", "revoked"]);
  });
});

describe("requestErrorKey", () => {
  it("explains a course that cannot be requested", () => {
    expect(requestErrorKey({ code: "P0001", message: "course_not_found" })).toBe("access.errCourseGone");
  });

  it("detects being offline", () => {
    expect(requestErrorKey({ name: "TypeError", message: "Failed to fetch" })).toBe("common.errOffline");
  });

  it("falls back to the generic message", () => {
    expect(requestErrorKey({ message: "staff_has_access" })).toBe("common.errGeneric");
    expect(requestErrorKey(null)).toBe("common.errGeneric");
  });
});
