import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CourseRow, CourseTypeRow, InstructorRow, LessonRow, PhaseRow } from "./types";

// Reads for the public catalogue, as the visitor (Row Level Security decides):
// visitors and students get published content only, staff also see drafts.
// Only outline tables are read here, never lesson_content, and instructors
// without their linked account id. The course's public intro video comes from
// course_intro_videos (decision 23).

const INSTRUCTOR_COLUMNS = "id, name_am, name_en, role_am, role_en, bio_am, bio_en, photo_path";
export type PublicInstructor = Omit<InstructorRow, "user_id">;

export type CatalogueType = CourseTypeRow & { courseCount: number };

export const getCourseTypes = cache(async (): Promise<CatalogueType[]> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("course_types")
    .select("*, courses(count)")
    .order("position")
    .order("created_at");
  if (error) throw error;
  return ((data ?? []) as (CourseTypeRow & { courses: { count: number }[] })[]).map(({ courses, ...type }) => ({
    ...type,
    courseCount: courses[0]?.count ?? 0,
  }));
});

export type CatalogueCourse = Pick<
  CourseRow,
  "id" | "slug" | "title_am" | "title_en" | "summary_am" | "summary_en" | "cover_path" | "published"
> & {
  instructor: PublicInstructor | null;
  phaseCount: number;
  lessonCount: number;
  totalSeconds: number;
};

export const getCourseTypeBySlug = cache(
  async (slug: string): Promise<{ type: CourseTypeRow; courses: CatalogueCourse[] } | null> => {
    const supabase = await createSupabaseServerClient();
    const { data: type, error } = await supabase.from("course_types").select("*").eq("slug", slug).maybeSingle();
    if (error) throw error;
    if (!type) return null;

    const { data, error: coursesError } = await supabase
      .from("courses")
      .select(
        `id, slug, title_am, title_en, summary_am, summary_en, cover_path, published, instructors(${INSTRUCTOR_COLUMNS}), phases(count), lessons(duration_seconds)`,
      )
      .eq("type_id", type.id)
      .order("position")
      .order("created_at");
    if (coursesError) throw coursesError;

    type Row = Omit<CatalogueCourse, "instructor" | "phaseCount" | "lessonCount" | "totalSeconds"> & {
      instructors: PublicInstructor | null;
      phases: { count: number }[];
      lessons: { duration_seconds: number }[];
    };
    const courses = ((data ?? []) as unknown as Row[]).map(({ instructors, phases, lessons, ...course }) => ({
      ...course,
      instructor: instructors,
      phaseCount: phases[0]?.count ?? 0,
      lessonCount: lessons.length,
      totalSeconds: lessons.reduce((sum, lesson) => sum + lesson.duration_seconds, 0),
    }));
    return { type: type as CourseTypeRow, courses };
  },
);

export type PreviewLesson = Pick<LessonRow, "id" | "title_am" | "title_en" | "duration_seconds" | "published">;
export type PreviewPhase = Pick<PhaseRow, "id" | "title_am" | "title_en"> & { lessons: PreviewLesson[] };

export type CoursePreview = {
  course: CourseRow;
  type: Pick<CourseTypeRow, "id" | "slug" | "title_am" | "title_en"> | null;
  instructor: PublicInstructor | null;
  phases: PreviewPhase[];
  lessonCount: number;
  totalSeconds: number;
  /** The public intro video IDs (decision 23), or null. */
  intro: { video_am: string | null; video_en: string | null } | null;
};

export const getCoursePreview = cache(async (slug: string): Promise<CoursePreview | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("courses")
    .select(`*, course_types(id, slug, title_am, title_en), instructors(${INSTRUCTOR_COLUMNS})`)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const {
    course_types: type,
    instructors: instructor,
    ...course
  } = data as CourseRow & {
    course_types: CoursePreview["type"];
    instructors: PublicInstructor | null;
  };

  const [phasesResult, lessonsResult, introResult] = await Promise.all([
    supabase.from("phases").select("id, title_am, title_en").eq("course_id", course.id).order("position").order("created_at"),
    supabase
      .from("lessons")
      .select("id, phase_id, title_am, title_en, duration_seconds, published")
      .eq("course_id", course.id)
      .order("position")
      .order("created_at"),
    supabase.from("course_intro_videos").select("video_am, video_en").eq("course_id", course.id).maybeSingle(),
  ]);
  if (phasesResult.error) throw phasesResult.error;
  if (lessonsResult.error) throw lessonsResult.error;

  const lessons = (lessonsResult.data ?? []) as (PreviewLesson & { phase_id: string })[];
  const phases = ((phasesResult.data ?? []) as PreviewPhase[])
    .map((phase) => ({ ...phase, lessons: lessons.filter((lesson) => lesson.phase_id === phase.id) }))
    // An empty phase says nothing to a visitor.
    .filter((phase) => phase.lessons.length > 0);

  return {
    course,
    type,
    instructor,
    phases,
    lessonCount: lessons.length,
    totalSeconds: lessons.reduce((sum, lesson) => sum + lesson.duration_seconds, 0),
    // A missing intro must not break the page, so its error is not thrown.
    intro: (introResult.data as CoursePreview["intro"]) ?? null,
  };
});
