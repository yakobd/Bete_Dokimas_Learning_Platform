// Role helpers shared by server and client code. Roles come only from the
// user_roles table (never from user_metadata); these functions only decide
// where to send people and what to show. The database enforces access.

export const STAFF_ROLES = ["teacher", "admin", "super_admin"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
/** The role shown next to a person's name. Students have no staff role. */
export type DisplayRole = StaffRole | "student";

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

export function isAdminRole(roles: readonly StaffRole[]): boolean {
  return roles.includes("admin") || roles.includes("super_admin");
}

/** The highest role a person holds. */
export function primaryRole(roles: readonly StaffRole[]): DisplayRole {
  if (roles.includes("super_admin")) return "super_admin";
  if (roles.includes("admin")) return "admin";
  if (roles.includes("teacher")) return "teacher";
  return "student";
}

/** Each person's start page (without the /am or /en prefix). */
export function homePath(roles: readonly StaffRole[]): "/admin" | "/teacher" | "/me" {
  if (isAdminRole(roles)) return "/admin";
  if (roles.includes("teacher")) return "/teacher";
  return "/me";
}

/**
 * Accepts a "next" path only if it is a plain path inside this site, such as
 * "/me" or "/super/staff". Anything else (other sites, "//evil.com",
 * backslashes, query strings) returns null, so login cannot be used to
 * redirect people elsewhere.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!/^\/[A-Za-z0-9\-_/]*$/.test(next)) return null;
  if (next.startsWith("//")) return null;
  return next;
}
