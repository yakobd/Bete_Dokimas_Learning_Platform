import "server-only";
import type { CurrentUser } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/roles";
import { getLearnCourseById, type LearnCourse, type LearnLesson } from "@/lib/learning/data";
import { coursePercent, lessonStates, nextLessonId } from "@/lib/learning/outline";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// What teachers and admins see of their students: progress, assignments to
// review and questions. Read as the signed-in person, so Row Level Security
// keeps a teacher to their own courses. Student names come from
// course_people(), which never returns email or phone (decision 21); only
// admins, who may read profiles, also get contact details.

/** Courses in this person's scope: every course for admins, assigned ones for teachers. */
export async function getScopeCourses(user: CurrentUser): Promise<LearnCourse[]> {
  const supabase = await createSupabaseServerClient();
  let ids: string[];
  if (isAdminRole(user.roles)) {
    const { data, error } = await supabase.from("courses").select("id").order("position").order("created_at");
    if (error) throw error;
    ids = (data ?? []).map((c) => c.id as string);
  } else {
    const { data, error } = await supabase.from("course_teachers").select("course_id").eq("user_id", user.id);
    if (error) throw error;
    const mine = new Set((data ?? []).map((r) => r.course_id as string));
    if (mine.size === 0) return [];
    const { data: ordered, error: orderError } = await supabase
      .from("courses")
      .select("id")
      .in("id", [...mine])
      .order("position")
      .order("created_at");
    if (orderError) throw orderError;
    ids = (ordered ?? []).map((c) => c.id as string);
  }
  const courses = await Promise.all(ids.map((id) => getLearnCourseById(id)));
  return courses.filter((c): c is LearnCourse => c !== null);
}

type Titled = { title_am: string; title_en: string };

export type ProgressItem = {
  userId: string;
  name: string;
  email: string | null;
  phone: string | null;
  partner: string | null;
  course: Titled & { id: string; slug: string };
  percent: number;
  /** The lesson they are on; null when the course is finished (or empty). */
  current: Titled | null;
  finished: boolean;
  accepted: number;
  waiting: number;
  lastActive: string | null;
};

export type ReviewItem = {
  id: string;
  userId: string;
  name: string;
  course: Titled;
  lesson: Titled & { id: string };
  prompt: Titled | null;
  body: string;
  filePath: string | null;
  fileName: string | null;
  submittedAt: string;
};

export type QuestionItem = {
  id: string;
  name: string;
  course: Titled;
  lesson: Titled & { id: string };
  body: string;
  createdAt: string;
  replies: { id: string; author_name: string; body: string; created_at: string }[];
};

export type Board = { progress: ProgressItem[]; reviews: ReviewItem[]; questions: QuestionItem[]; openQuestions: number };

const QUESTION_LIMIT = 200;

type PersonRow = { user_id: string; full_name: string; couple_id: string | null; status: string };

export async function getBoard(courses: LearnCourse[], withContact: boolean): Promise<Board> {
  if (courses.length === 0) return { progress: [], reviews: [], questions: [], openQuestions: 0 };
  const supabase = await createSupabaseServerClient();
  const courseIds = courses.map((c) => c.id);

  const [peopleResults, progressResult, submissionsResult, questionsResult] = await Promise.all([
    Promise.all(courses.map((c) => supabase.rpc("course_people", { p_course: c.id }))),
    supabase.from("lesson_progress").select("user_id, lesson_id, course_id, completed_at, last_seen_at").in("course_id", courseIds),
    supabase
      .from("assignment_submissions")
      .select("id, user_id, lesson_id, course_id, body, file_path, file_name, status, submitted_at")
      .in("course_id", courseIds)
      .order("submitted_at"),
    supabase
      .from("lesson_questions")
      .select("id, user_id, lesson_id, course_id, body, created_at, question_replies(id, author_name, body, created_at)")
      .in("course_id", courseIds)
      .order("created_at", { ascending: false })
      .limit(QUESTION_LIMIT),
  ]);
  for (const r of [...peopleResults, progressResult, submissionsResult, questionsResult]) {
    if (r.error) throw r.error;
  }

  // Names of everyone who ever asked for one of these courses.
  const names = new Map<string, string>();
  const approved = new Map<string, PersonRow[]>();
  peopleResults.forEach((result, i) => {
    const rows = (result.data ?? []) as PersonRow[];
    for (const p of rows) names.set(p.user_id, p.full_name);
    approved.set(
      courseIds[i],
      rows.filter((p) => p.status === "approved"),
    );
  });
  const nameOf = (id: string) => names.get(id) ?? "";

  const contacts = new Map<string, { email: string | null; phone: string | null }>();
  if (withContact && names.size > 0) {
    const { data, error } = await supabase.from("profiles").select("id, email, phone").in("id", [...names.keys()]);
    if (error) throw error;
    for (const p of data ?? []) contacts.set(p.id, { email: p.email ?? null, phone: p.phone || null });
  }

  const lessons = new Map<string, LearnLesson & { course: LearnCourse }>();
  for (const course of courses) {
    for (const phase of course.phases) for (const lesson of phase.lessons) lessons.set(lesson.id, { ...lesson, course });
  }
  const lessonOf = (id: string): Titled & { id: string } => {
    const l = lessons.get(id);
    return { id, title_am: l?.title_am ?? "", title_en: l?.title_en ?? "" };
  };
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const courseOf = (id: string): Titled => {
    const c = courseById.get(id);
    return { title_am: c?.title_am ?? "", title_en: c?.title_en ?? "" };
  };

  // Progress, one row per approved student per course.
  type P = { user_id: string; lesson_id: string; course_id: string; completed_at: string | null; last_seen_at: string | null };
  const progressRows = (progressResult.data ?? []) as P[];
  type S = {
    id: string;
    user_id: string;
    lesson_id: string;
    course_id: string;
    body: string;
    file_path: string | null;
    file_name: string | null;
    status: "submitted" | "accepted" | "needs_revision";
    submitted_at: string;
  };
  const submissions = (submissionsResult.data ?? []) as S[];

  const progress: ProgressItem[] = [];
  for (const course of courses) {
    const people = approved.get(course.id) ?? [];
    for (const person of people) {
      const mine = progressRows.filter((r) => r.course_id === course.id && r.user_id === person.user_id);
      const completed = new Set(mine.filter((r) => r.completed_at).map((r) => r.lesson_id));
      const states = lessonStates(course.order, course.sequential, completed);
      const nextId = nextLessonId(course.order, states);
      const next = nextId ? lessons.get(nextId) : undefined;
      const work = submissions.filter((s) => s.course_id === course.id && s.user_id === person.user_id);
      const seen = mine.map((r) => r.last_seen_at).filter((v): v is string => Boolean(v)).sort();
      const partner = person.couple_id
        ? people.find((p) => p.couple_id === person.couple_id && p.user_id !== person.user_id)
        : undefined;
      const contact = contacts.get(person.user_id);
      progress.push({
        userId: person.user_id,
        name: person.full_name,
        email: contact?.email ?? null,
        phone: contact?.phone ?? null,
        partner: partner?.full_name ?? null,
        course: { id: course.id, slug: course.slug, title_am: course.title_am, title_en: course.title_en },
        percent: coursePercent(course.order, completed),
        current: next ? { title_am: next.title_am, title_en: next.title_en } : null,
        finished: course.order.length > 0 && !nextId,
        accepted: work.filter((s) => s.status === "accepted").length,
        waiting: work.filter((s) => s.status === "submitted").length,
        lastActive: seen.at(-1) ?? null,
      });
    }
  }
  progress.sort((a, b) => (b.lastActive ?? "").localeCompare(a.lastActive ?? "") || a.name.localeCompare(b.name));

  // The review queue, oldest first, with the assignment prompt.
  const pending = submissions.filter((s) => s.status === "submitted");
  const prompts = new Map<string, Titled>();
  if (pending.length > 0) {
    const { data, error } = await supabase
      .from("assignments")
      .select("lesson_id, prompt_am, prompt_en")
      .in("lesson_id", [...new Set(pending.map((s) => s.lesson_id))]);
    if (error) throw error;
    for (const a of data ?? []) prompts.set(a.lesson_id, { title_am: a.prompt_am, title_en: a.prompt_en });
  }
  const reviews: ReviewItem[] = pending.map((s) => ({
    id: s.id,
    userId: s.user_id,
    name: nameOf(s.user_id),
    course: courseOf(s.course_id),
    lesson: lessonOf(s.lesson_id),
    prompt: prompts.get(s.lesson_id) ?? null,
    body: s.body,
    filePath: s.file_path,
    fileName: s.file_name,
    submittedAt: s.submitted_at,
  }));

  // Questions: unanswered first, newest first within each group.
  type Q = {
    id: string;
    user_id: string;
    lesson_id: string;
    course_id: string;
    body: string;
    created_at: string;
    question_replies: QuestionItem["replies"] | null;
  };
  const questions: QuestionItem[] = ((questionsResult.data ?? []) as Q[])
    .map((q) => ({
      id: q.id,
      name: nameOf(q.user_id),
      course: courseOf(q.course_id),
      lesson: lessonOf(q.lesson_id),
      body: q.body,
      createdAt: q.created_at,
      replies: [...(q.question_replies ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at)),
    }))
    .sort((a, b) => Number(a.replies.length > 0) - Number(b.replies.length > 0));

  return {
    progress,
    reviews,
    questions,
    openQuestions: questions.filter((q) => q.replies.length === 0).length,
  };
}
