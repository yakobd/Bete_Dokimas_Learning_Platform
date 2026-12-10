"use server";

import { getCurrentUser } from "@/lib/auth/session";
import { isEmailConfigured, sendEmail, type SendResult } from "@/lib/email/send";
import { replyEmail, reviewEmail, type EmailMessage, type StudentEmailBase } from "@/lib/email/teaching";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/serviceRole";

// Teacher and admin actions on student work. The decision is made by the
// database functions review_submission() and reply_question(), as the
// signed-in person: they refuse anyone who does not teach the course and is
// not an admin, and write the audit rows. This file only adds the email.
//
// Teachers may not read student profiles (decision 21), so the student's
// email address is looked up with the service-role key, on the server, and
// only after the database has accepted the review or reply.

export type TeachErrorKey = "studio.errForbidden" | "teacher.errReviewed" | "teacher.errFeedback" | "common.errGeneric";
export type TeachResult = { ok: true; email: SendResult } | { ok: false; error: TeachErrorKey };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TEXT = 4000;

function errorKey(error: { message?: string; code?: string }): TeachErrorKey {
  const message = error.message ?? "";
  if (message.includes("forbidden") || error.code === "42501") return "studio.errForbidden";
  if (message.includes("already_reviewed") || message.includes("submission_not_found")) return "teacher.errReviewed";
  if (message.includes("feedback_required")) return "teacher.errFeedback";
  console.error("Teaching action failed:", error);
  return "common.errGeneric";
}

export async function reviewSubmission(id: unknown, status: unknown, feedback: unknown): Promise<TeachResult> {
  if (
    typeof id !== "string" ||
    !UUID.test(id) ||
    (status !== "accepted" && status !== "needs_revision") ||
    (feedback !== null && typeof feedback !== "string") ||
    (typeof feedback === "string" && feedback.length > MAX_TEXT)
  ) {
    return { ok: false, error: "common.errGeneric" };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("review_submission", {
    p_id: id,
    p_status: status,
    p_feedback: feedback,
  });
  if (error) return { ok: false, error: errorKey(error) };

  // The review is saved. From here on a problem only affects the email.
  const saved = data as { user_id: string; lesson_id: string };
  const text = typeof feedback === "string" ? feedback : null;
  const email = await notifyStudent(saved.user_id, saved.lesson_id, (common) =>
    reviewEmail({ ...common, status, feedback: text }),
  );
  return { ok: true, email };
}

export async function replyQuestion(questionId: unknown, body: unknown): Promise<TeachResult> {
  if (typeof questionId !== "string" || !UUID.test(questionId) || typeof body !== "string" || body.length > MAX_TEXT) {
    return { ok: false, error: "common.errGeneric" };
  }
  if (!body.trim()) return { ok: false, error: "common.errGeneric" };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("reply_question", { p_question: questionId, p_body: body });
  if (error) return { ok: false, error: errorKey(error) };

  const saved = data as { user_id: string; lesson_id: string };
  const email = await notifyStudent(saved.user_id, saved.lesson_id, (common) => replyEmail({ ...common, reply: body }));
  return { ok: true, email };
}


async function notifyStudent(
  studentId: string,
  lessonId: string,
  build: (base: StudentEmailBase) => EmailMessage,
): Promise<SendResult> {
  if (!isEmailConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return "not_configured";
  try {
    const me = await getCurrentUser();
    const admin = createSupabaseServiceRoleClient();
    const [profile, lesson] = await Promise.all([
      admin.from("profiles").select("full_name, email, preferred_locale").eq("id", studentId).maybeSingle(),
      admin.from("lessons").select("title_am, title_en").eq("id", lessonId).maybeSingle(),
    ]);
    if (profile.error) throw profile.error;
    if (lesson.error) throw lesson.error;
    if (!profile.data?.email || !lesson.data) return "failed";

    const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3030").replace(/\/+$/, "");
    const message = build({
      fullName: profile.data.full_name ?? "",
      locale: profile.data.preferred_locale === "en" ? "en" : "am",
      staffName: me?.fullName || me?.email || "",
      lessonTitleAm: lesson.data.title_am,
      lessonTitleEn: lesson.data.title_en,
      lessonUrlAm: `${site}/am/lessons/${lessonId}`,
      lessonUrlEn: `${site}/en/lessons/${lessonId}`,
    });
    return await sendEmail({ to: profile.data.email, ...message });
  } catch (caught) {
    console.error("Student email failed:", caught);
    return "failed";
  }
}
