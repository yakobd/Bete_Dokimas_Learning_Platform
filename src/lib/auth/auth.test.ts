import { describe, expect, it } from "vitest";
import { authErrorKey, rpcErrorKey } from "./errors";
import { homePath, isStaffRole, primaryRole, safeNextPath } from "./roles";
import { isValidEmail, isValidName, isValidPhone, normalizeInviteCode } from "./validation";

describe("roles", () => {
  it("sends each person to their start page", () => {
    expect(homePath([])).toBe("/me");
    expect(homePath(["teacher"])).toBe("/teacher");
    expect(homePath(["admin"])).toBe("/admin");
    expect(homePath(["super_admin"])).toBe("/admin");
    expect(homePath(["teacher", "admin"])).toBe("/admin");
  });

  it("shows the highest role", () => {
    expect(primaryRole([])).toBe("student");
    expect(primaryRole(["teacher", "super_admin"])).toBe("super_admin");
    expect(primaryRole(["teacher", "admin"])).toBe("admin");
  });

  it("accepts only known staff roles", () => {
    expect(isStaffRole("admin")).toBe(true);
    expect(isStaffRole("student")).toBe(false);
    expect(isStaffRole("Admin")).toBe(false);
    expect(isStaffRole(null)).toBe(false);
  });
});

describe("safeNextPath (no redirects to other sites)", () => {
  it("allows plain paths inside the site", () => {
    expect(safeNextPath("/me")).toBe("/me");
    expect(safeNextPath("/super/staff")).toBe("/super/staff");
  });

  it.each([
    [null],
    [""],
    ["me"],
    ["//evil.example"],
    ["/\\evil.example"],
    ["https://evil.example"],
    ["/me?x=1"],
    ["/me#top"],
    ["/%2F%2Fevil.example"],
    ["javascript:alert(1)"],
  ])("rejects %s", (value) => {
    expect(safeNextPath(value)).toBeNull();
  });
});

describe("validation", () => {
  it("checks emails", () => {
    expect(isValidEmail("name@example.com")).toBe(true);
    expect(isValidEmail("  name@example.com ")).toBe(true);
    expect(isValidEmail("name@example")).toBe(false);
    expect(isValidEmail("name example.com")).toBe(false);
  });

  it("checks phone numbers", () => {
    expect(isValidPhone("+251 911 234 567")).toBe(true);
    expect(isValidPhone("0911-234567")).toBe(true);
    expect(isValidPhone("(011) 123 4567")).toBe(true);
    expect(isValidPhone("12345")).toBe(false);
    expect(isValidPhone("+251 91a 234 567")).toBe(false);
    expect(isValidPhone("1234567890123456")).toBe(false);
  });

  it("checks names, including Ge'ez", () => {
    expect(isValidName("ሳሙኤል ተሾመ")).toBe(true);
    expect(isValidName(" A ")).toBe(false);
    expect(isValidName("x".repeat(121))).toBe(false);
  });

  it("normalizes invite codes like the database does", () => {
    expect(normalizeInviteCode("abcd efgh")).toBe("ABCD-EFGH");
    expect(normalizeInviteCode("ABCD-EFGH")).toBe("ABCD-EFGH");
    expect(normalizeInviteCode(" abcdefgh ")).toBe("ABCD-EFGH");
    expect(normalizeInviteCode("ABC-EFGH")).toBeNull();
    expect(normalizeInviteCode("")).toBeNull();
  });
});

describe("error messages", () => {
  it("maps Supabase auth errors", () => {
    expect(authErrorKey({ code: "invalid_credentials", status: 400 })).toBe("auth.loginErr");
    expect(authErrorKey({ code: "email_not_confirmed" })).toBe("auth.notConfirmed");
    expect(authErrorKey({ code: "over_email_send_rate_limit", status: 429 })).toBe("common.errRateLimit");
    expect(authErrorKey({ status: 429 })).toBe("common.errRateLimit");
    expect(authErrorKey({ name: "AuthRetryableFetchError", status: 0 })).toBe("common.errOffline");
    expect(authErrorKey({ code: "something_new" })).toBe("common.errGeneric");
    expect(authErrorKey(null)).toBe("common.errGeneric");
  });

  it("maps database function errors", () => {
    expect(rpcErrorKey({ message: "invalid_code" })).toBe("couple.errInvalid");
    expect(rpcErrorKey({ message: "couple_full" })).toBe("couple.errFull");
    expect(rpcErrorKey({ message: "cannot_change_own_role" })).toBe("super.selfRole");
    expect(rpcErrorKey({ message: "permission denied" })).toBe("common.errGeneric");
  });
});
