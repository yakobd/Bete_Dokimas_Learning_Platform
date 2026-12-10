"use server";

import { approvalEmail } from "@/lib/email/approval";
import { sendEmail, type SendResult } from "@/lib/email/send";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Admin decisions on course requests. The decision itself is made by the
// database function decide_access(), as the signed-in admin: it refuses
// anyone who is not an admin and writes the audit rows. This action only
// adds the approval email afterwards.

export type DecideErrorKey = "studio.errForbidden" | "access.errChanged" | "common.errGeneric";

export type DecideResult =
  | { ok: true; emails: { sent: number; failed: number; notConfigured: number } }
  | { ok: false; error: DecideErrorKey };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DECISIONS = ["approved", "rejected", "revoked"] as const;
type Decision = (typeof DECISIONS)[number];

export async function decideAccess(ids: unknown, status: unknown): Promise<DecideResult> {
  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    ids.length > 50 ||
    !ids.every((id) => typeof id === "string" && UUID.test(id)) ||
    !DECISIONS.includes(status as Decision)
  ) {
    return { ok: false, error: "common.errGeneric" };
  }
  const requestIds = [...new Set(ids as string[])];

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("decide_access", { p_ids: requestIds, p_status: status });
  if (error) {
    const message = error.message ?? "";
    if (message.includes("forbidden") || error.code === "42501") return { ok: false, error: "studio.errForbidden" };
    if (message.includes("invalid_transition") || message.includes("request_not_found")) {
      return { ok: false, error: "access.errChanged" };
    }
    console.error("decide_access failed:", error);
    return { ok: false, error: "common.errGeneric" };
  }

  const emails = { sent: 0, failed: 0, notConfigured: 0 };
  if (status !== "approved") return { ok: true, emails };

  // The decision is saved. From here on a problem only affects the email.
  const results = await sendApprovalEmails(requestIds).catch((caught): SendResult[] => {
    console.error("Approval emails failed:", caught);
    return requestIds.map(() => "failed");
  });
  for (const result of results) {
    if (result === "sent") emails.sent++;
    else if (result === "not_configured") emails.notConfigured++;
    else emails.failed++;
  }
  return { ok: true, emails };
}

async function sendApprovalEmails(requestIds: string[]): Promise<SendResult[]> {
  const supabase = await createSupabaseServerClient();
  const { data: rows, error } = await supabase
    .from("course_access")
    .select("user_id, course_id")
    .in("id", requestIds)
    .eq("status", "approved");
  if (error) throw error;
  if (!rows || rows.length === 0) return [];

  const [profilesResult, coursesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, preferred_locale")
      .in("id", [...new Set(rows.map((r) => r.user_id))]),
    supabase
      .from("courses")
      .select("id, slug, title_am, title_en")
      .in("id", [...new Set(rows.map((r) => r.course_id))]),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (coursesResult.error) throw coursesResult.error;

  const profiles = new Map((profilesResult.data ?? []).map((p) => [p.id, p]));
  const courses = new Map((coursesResult.data ?? []).map((c) => [c.id, c]));
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3030").replace(/\/+$/, "");

  return Promise.all(
    rows.map(async (row): Promise<SendResult> => {
      const profile = profiles.get(row.user_id);
      const course = courses.get(row.course_id);
      if (!profile?.email || !course) return "failed";
      const message = approvalEmail({
        fullName: profile.full_name ?? "",
        locale: profile.preferred_locale === "en" ? "en" : "am",
        courseTitleAm: course.title_am,
        courseTitleEn: course.title_en,
        courseUrlAm: `${site}/am/courses/${course.slug}`,
        courseUrlEn: `${site}/en/courses/${course.slug}`,
      });
      return sendEmail({ to: profile.email, ...message });
    }),
  );
}
