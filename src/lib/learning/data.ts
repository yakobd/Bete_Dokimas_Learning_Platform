import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { byPosition, coursePercent, lessonStates, nextLessonId, type LessonState } from "./outline";

// Reads for the learning pages, as the signed-in person: Row Level Security
// decides what comes back (gated content only for unlocked lessons).

export type LearnLesson = { id: string; title_am: string; title_en: string; duration_seconds: number };
export type LearnPhase = { id: string; title_am: string; title_en: string; lessons: LearnLesson[] };
export type LearnCourse = {
  id: string;
  slug: string;
  title_am: string;
  title_en: string;
  sequential: boolean;
  published: boolean;
  instructor: { name_am: string; name_en: string } | null;
  phases: LearnPhase[];
  /** Published lesson ids in course order. */
  order: string[];
};

type LessonRow = LearnLesson & { position: number; created_at: string; published: boolean };
type PhaseRow = { id: string; title_am: string; title_en: string; position: number; created_at: string; lessons: LessonRow[] };
type CourseRow = Omit<LearnCourse, "instructor" | "phases" | "order"> & {
  instructors: LearnCourse["instructor"];
  phases: PhaseRow[];
};

const COURSE_SELECT =
  "id, slug, title_am, title_en, sequential, published, instructors(name_am, name_en), " +
  "phases(id, title_am, title_en, position, created_at, lessons(id, title_am, title_en, duration_seconds, position, created_at, published))";

function toCourse(row: CourseRow): LearnCourse {
  // Only published lessons are part of the learning path, also for staff.
  const phases = [...row.phases].sort(byPosition).map((phase) => ({
    id: phase.id,
    title_am: phase.title_am,
    title_en: phase.title_en,
    lessons: phase.lessons
      .filter((lesson) => lesson.published)
      .sort(byPosition)
      .map(({ id, title_am, title_en, duration_seconds }) => ({ id, title_am, title_en, duration_seconds })),
  }));
  const { instructors, phases: _ignored, ...course } = row;
  void _ignored;
  return { ...course, instructor: instructors, phases, order: phases.flatMap((p) => p.lessons.map((l) => l.id)) };
}

export const getLearnCourseBySlug = cache(async (slug: string): Promise<LearnCourse | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("courses").select(COURSE_SELECT).eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data ? toCourse(data as unknown as CourseRow) : null;
});

export const getLearnCourseById = cache(async (id: string): Promise<LearnCourse | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("courses").select(COURSE_SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toCourse(data as unknown as CourseRow) : null;
});

/** Staff, or an approved request (the database function decides). */
export const canStudy = cache(async (courseId: string): Promise<boolean> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("has_access", { p_course: courseId });
  if (error) throw error;
  return data === true;
});

export type ProgressRow = {
  user_id: string;
  lesson_id: string;
  watched_seconds: number;
  last_position: number;
  video_duration: number;
  completed_at: string | null;
};

/** Progress rows of these people in these courses (own and partner's are readable). */
export async function getProgress(courseIds: string[], userIds: string[]): Promise<ProgressRow[]> {
  if (courseIds.length === 0 || userIds.length === 0) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("lesson_progress")
    .select("user_id, lesson_id, watched_seconds, last_position, video_duration, completed_at")
    .in("course_id", courseIds)
    .in("user_id", userIds);
  if (error) throw error;
  return ((data ?? []) as ProgressRow[]).map((row) => ({
    ...row,
    watched_seconds: Number(row.watched_seconds),
    last_position: Number(row.last_position),
    video_duration: Number(row.video_duration),
  }));
}

export function completedSet(rows: ProgressRow[], userId: string): Set<string> {
  return new Set(rows.filter((r) => r.user_id === userId && r.completed_at).map((r) => r.lesson_id));
}

export type CourseView = {
  course: LearnCourse;
  states: Record<string, LessonState>;
  completed: Set<string>;
  next: string | null;
  progress: Map<string, ProgressRow>;
};

/** The course with this person's lesson states, as shown on the outline. */
export async function getCourseView(course: LearnCourse, userId: string, staff: boolean): Promise<CourseView> {
  const rows = await getProgress([course.id], [userId]);
  const completed = completedSet(rows, userId);
  const states = lessonStates(course.order, course.sequential, completed, staff);
  return {
    course,
    states,
    completed,
    next: nextLessonId(course.order, states),
    progress: new Map(rows.filter((r) => r.user_id === userId).map((r) => [r.lesson_id, r])),
  };
}

export type DashboardCourse = {
  course: LearnCourse;
  done: number;
  total: number;
  percent: number;
  next: LearnLesson | null;
  started: boolean;
  partnerPercent: number | null;
};

/**
 * Approved courses for the dashboard: this person's progress and next
 * lesson, and the partner's percentage when there is a partner. Courses that
 * are no longer published are not readable by students and are skipped.
 */
export async function getDashboardCourses(courseIds: string[], userId: string, partnerId: string | null): Promise<DashboardCourse[]> {
  const courses = (await Promise.all(courseIds.map((id) => getLearnCourseById(id)))).filter(
    (c): c is LearnCourse => c !== null,
  );
  const rows = await getProgress(
    courses.map((c) => c.id),
    partnerId ? [userId, partnerId] : [userId],
  );
  const mine = completedSet(rows, userId);
  const theirs = partnerId ? completedSet(rows, partnerId) : null;
  return courses.map((course) => {
    const states = lessonStates(course.order, course.sequential, mine);
    const nextId = nextLessonId(course.order, states);
    const next = nextId ? (course.phases.flatMap((p) => p.lessons).find((l) => l.id === nextId) ?? null) : null;
    const started = nextId ? rows.some((r) => r.user_id === userId && r.lesson_id === nextId && r.last_position > 0) : false;
    return {
      course,
      done: course.order.filter((id) => mine.has(id)).length,
      total: course.order.length,
      percent: coursePercent(course.order, mine),
      next,
      started,
      partnerPercent: theirs ? coursePercent(course.order, theirs) : null,
    };
  });
}
