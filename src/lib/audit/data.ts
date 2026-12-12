import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// The audit log, for the super admin (Row Level Security returns nothing to
// anyone else). Each entry gets readable names for the people and courses
// its details point at.

export const AUDIT_CATEGORIES = ["access", "staff", "content", "teaching", "accounts"] as const;
export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

const PREFIXES: Record<AuditCategory, string[]> = {
  access: ["access."],
  staff: ["role.", "staff.", "course_teachers."],
  content: [
    "course_types.",
    "instructors.",
    "courses.",
    "phases.",
    "lessons.",
    "lesson_content.",
    "lesson_files.",
    "exercises.",
    "exercise_keys.",
    "assignments.",
    "course_intro_videos.",
    "site_settings.",
  ],
  teaching: ["submission.", "question."],
  accounts: ["couple.", "account."],
};

export function isAuditCategory(value: unknown): value is AuditCategory {
  return AUDIT_CATEGORIES.includes(value as AuditCategory);
}

export type AuditItem = {
  id: number;
  at: string;
  actor: string | null;
  action: string;
  /** Readable details, such as a lesson title, a role or a student's name. */
  parts: string[];
};

type Row = {
  id: number;
  actor_id: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getAuditLog({
  limit,
  category,
  actor,
}: {
  limit: number;
  category?: AuditCategory | null;
  actor?: string | null;
}): Promise<AuditItem[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("audit_log")
    .select("id, actor_id, action, target_type, target_id, details, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (category) query = query.or(PREFIXES[category].map((p) => `action.like.${p}*`).join(","));
  if (actor && UUID.test(actor)) query = query.eq("actor_id", actor);
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []) as Row[];

  // Names for everyone and every course the entries mention.
  const userIds = new Set<string>();
  const courseIds = new Set<string>();
  for (const row of rows) {
    if (row.actor_id) userIds.add(row.actor_id);
    const d = row.details ?? {};
    if (typeof d.user_id === "string" && UUID.test(d.user_id)) userIds.add(d.user_id);
    if (typeof d.course_id === "string" && UUID.test(d.course_id)) courseIds.add(d.course_id);
    if (row.target_type === "user" && row.target_id && UUID.test(row.target_id)) userIds.add(row.target_id);
  }
  const [people, courses] = await Promise.all([
    userIds.size
      ? supabase.from("profiles").select("id, full_name, email").in("id", [...userIds])
      : Promise.resolve({ data: [], error: null }),
    courseIds.size
      ? supabase.from("courses").select("id, title_en").in("id", [...courseIds])
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (people.error) throw people.error;
  if (courses.error) throw courses.error;
  const names = new Map(
    ((people.data ?? []) as { id: string; full_name: string; email: string | null }[]).map((p) => [
      p.id,
      p.full_name || p.email || "",
    ]),
  );
  const titles = new Map(((courses.data ?? []) as { id: string; title_en: string }[]).map((c) => [c.id, c.title_en]));
  const short = (id: string) => id.slice(0, 8);

  return rows.map((row) => {
    const d = row.details ?? {};
    const parts: string[] = [];
    if (row.target_type === "user" && row.target_id) parts.push(names.get(row.target_id) || short(row.target_id));
    for (const [key, value] of Object.entries(d)) {
      if (value === null || value === undefined || value === "") continue;
      if (key === "user_id" && typeof value === "string") parts.push(names.get(value) || short(value));
      else if (key === "course_id" && typeof value === "string") parts.push(titles.get(value) || short(value));
      else if (key === "lesson_id" || key === "request_id" || key === "id") continue;
      else if (Array.isArray(value)) parts.push(`${key}: ${value.join(", ")}`);
      else if (typeof value === "object") continue;
      else if (key === "title") parts.push(String(value));
      else parts.push(`${key}: ${String(value)}`);
    }
    return {
      id: row.id,
      at: row.created_at,
      actor: row.actor_id ? names.get(row.actor_id) || short(row.actor_id) : null,
      action: row.action,
      parts,
    };
  });
}
