import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAccessStatus, type AccessStatus } from "./status";

// The admin's request queue, read with the admin's own session: Row Level
// Security lets admins read every request, profile and course.

export type QueuePerson = { id: string; fullName: string; email: string; phone: string; coupleId: string | null };
export type QueueCourse = { id: string; title_am: string; title_en: string; instructor: { name_am: string; name_en: string } | null };

export type QueueRow = {
  id: string;
  status: AccessStatus;
  requestedAt: string;
  decidedAt: string | null;
  note: string | null;
  person: QueuePerson;
  course: QueueCourse;
  decidedBy: QueuePerson | null;
};

/** Pending requests of one couple (or one person) for one course. */
export type QueueGroup = { key: string; course: QueueCourse; rows: QueueRow[]; requestedAt: string };

/** How many decided rows the history shows. Older ones stay in the database. */
export const HISTORY_LIMIT = 200;

const unknownPerson = (id: string): QueuePerson => ({ id, fullName: "", email: "", phone: "", coupleId: null });

export async function getRequestQueue(): Promise<{ groups: QueueGroup[]; history: QueueRow[] }> {
  const supabase = await createSupabaseServerClient();

  const [pendingResult, historyResult] = await Promise.all([
    supabase
      .from("course_access")
      .select("id, user_id, course_id, status, requested_at, decided_by, decided_at, note")
      .eq("status", "pending")
      .order("requested_at"),
    supabase
      .from("course_access")
      .select("id, user_id, course_id, status, requested_at, decided_by, decided_at, note")
      .neq("status", "pending")
      .order("decided_at", { ascending: false })
      .limit(HISTORY_LIMIT),
  ]);
  if (pendingResult.error) throw pendingResult.error;
  if (historyResult.error) throw historyResult.error;
  const raw = [...(pendingResult.data ?? []), ...(historyResult.data ?? [])];

  const personIds = [...new Set(raw.flatMap((r) => (r.decided_by ? [r.user_id, r.decided_by] : [r.user_id])))];
  const courseIds = [...new Set(raw.map((r) => r.course_id))];

  const [profilesResult, coursesResult] = await Promise.all([
    personIds.length
      ? supabase.from("profiles").select("id, full_name, email, phone, couple_id").in("id", personIds)
      : Promise.resolve({ data: [], error: null }),
    courseIds.length
      ? supabase.from("courses").select("id, title_am, title_en, instructors(name_am, name_en)").in("id", courseIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (coursesResult.error) throw coursesResult.error;

  const people = new Map<string, QueuePerson>();
  for (const p of (profilesResult.data ?? []) as { id: string; full_name: string; email: string | null; phone: string; couple_id: string | null }[]) {
    people.set(p.id, { id: p.id, fullName: p.full_name, email: p.email ?? "", phone: p.phone, coupleId: p.couple_id });
  }
  const courses = new Map<string, QueueCourse>();
  type CourseRow = Omit<QueueCourse, "instructor"> & { instructors: QueueCourse["instructor"] };
  for (const c of (coursesResult.data ?? []) as unknown as CourseRow[]) {
    courses.set(c.id, { id: c.id, title_am: c.title_am, title_en: c.title_en, instructor: c.instructors });
  }

  const toRow = (r: (typeof raw)[number]): QueueRow | null => {
    const course = courses.get(r.course_id);
    if (!course || !isAccessStatus(r.status)) return null;
    return {
      id: r.id,
      status: r.status,
      requestedAt: r.requested_at,
      decidedAt: r.decided_at,
      note: r.note,
      person: people.get(r.user_id) ?? unknownPerson(r.user_id),
      course,
      decidedBy: r.decided_by ? (people.get(r.decided_by) ?? unknownPerson(r.decided_by)) : null,
    };
  };

  // Partners asking for the same course are decided together.
  const groups = new Map<string, QueueGroup>();
  for (const r of pendingResult.data ?? []) {
    const row = toRow(r);
    if (!row) continue;
    const key = `${row.person.coupleId ?? row.person.id}|${row.course.id}`;
    const group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { key, course: row.course, rows: [row], requestedAt: row.requestedAt });
  }

  const history = (historyResult.data ?? []).flatMap((r) => {
    const row = toRow(r);
    return row ? [row] : [];
  });

  return { groups: [...groups.values()], history };
}

/** Number of pending requests, for the admin navigation badge. */
export async function countPendingRequests(): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from("course_access")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  if (error) return 0;
  return count ?? 0;
}
