// Course access: the four states of a request (see decision 19).

import type { BadgeTone } from "@/components/ui/Badge";

export const ACCESS_STATUSES = ["pending", "approved", "rejected", "revoked"] as const;
export type AccessStatus = (typeof ACCESS_STATUSES)[number];

export function isAccessStatus(value: unknown): value is AccessStatus {
  return typeof value === "string" && (ACCESS_STATUSES as readonly string[]).includes(value);
}

export const STATUS_TONE: Record<AccessStatus, BadgeTone> = {
  pending: "warn",
  approved: "ok",
  rejected: "bad",
  revoked: "mute",
};

export type MyAccess = {
  courseId: string;
  status: AccessStatus;
  requestedAt: string;
  decidedAt: string | null;
};

/** Error keys for a student's own request. */
export type RequestErrorKey = "access.errCourseGone" | "common.errOffline" | "common.errGeneric";

type DbError = { code?: string; message?: string; name?: string } | null | undefined;

export function requestErrorKey(error: DbError): RequestErrorKey {
  const message = error?.message ?? "";
  if (error?.name === "TypeError" || /failed to fetch|network/i.test(message)) return "common.errOffline";
  if (message.includes("course_not_found")) return "access.errCourseGone";
  return "common.errGeneric";
}
