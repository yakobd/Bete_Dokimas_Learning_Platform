import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { StudioPage, requireAdmin } from "@/components/studio/StudioPage";
import { PublishToggle } from "@/components/studio/StudioControls";
import { localized } from "@/lib/content/text";
import type {
  AssignmentRow,
  CourseRow,
  ExerciseRow,
  LessonContentRow,
  LessonFileRow,
  LessonRow,
  PhaseRow,
} from "@/lib/content/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AssignmentForm } from "./AssignmentForm";
import { ExercisesEditor } from "./ExercisesEditor";
import { LessonFiles } from "./LessonFiles";
import { LessonForm } from "./LessonForm";

type Params = Promise<{ locale: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("studio.lesson") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Everything about one lesson: video, notes, exercises, assignment and files. */
export default async function LessonPage({ params }: { params: Params }) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!UUID.test(id)) notFound();
  const gate = await requireAdmin(`/admin/content/lessons/${id}`);
  if (gate.denied) return gate.denied;
  const t = await getTranslations();
  const supabase = await createSupabaseServerClient();

  const { data: lessonData } = await supabase.from("lessons").select("*").eq("id", id).maybeSingle();
  if (!lessonData) notFound();
  const lesson = lessonData as LessonRow;

  const [courseResult, phaseResult, contentResult, exercisesResult, keysResult, assignmentResult, filesResult] = await Promise.all([
    supabase.from("courses").select("id, title_am, title_en").eq("id", lesson.course_id).single(),
    supabase.from("phases").select("id, title_am, title_en").eq("id", lesson.phase_id).single(),
    supabase.from("lesson_content").select("*").eq("lesson_id", id).maybeSingle(),
    supabase.from("exercises").select("*").eq("lesson_id", id).order("position").order("created_at"),
    supabase.from("exercise_keys").select("exercise_id, correct_index, exercises!inner(lesson_id)").eq("exercises.lesson_id", id),
    supabase.from("assignments").select("*").eq("lesson_id", id).maybeSingle(),
    supabase.from("lesson_files").select("*").eq("lesson_id", id).order("position").order("created_at"),
  ]);

  const course = courseResult.data as Pick<CourseRow, "id" | "title_am" | "title_en">;
  const phase = phaseResult.data as Pick<PhaseRow, "id" | "title_am" | "title_en">;
  const content = (contentResult.data as LessonContentRow | null) ?? null;
  const keys = new Map(
    ((keysResult.data ?? []) as { exercise_id: string; correct_index: number }[]).map((key) => [key.exercise_id, key.correct_index]),
  );
  const exercises = ((exercisesResult.data ?? []) as ExerciseRow[]).map((exercise) => ({
    ...exercise,
    correct_index: keys.get(exercise.id) ?? null,
  }));
  const title = localized(locale, lesson.title_am, lesson.title_en);
  const courseTitle = localized(locale, course.title_am, course.title_en);

  return (
    <StudioPage
      crumbs={[
        { href: `/admin/content/courses/${course.id}`, label: courseTitle },
        { href: `/admin/content/lessons/${id}`, label: title },
      ]}
      title={title}
      subtitle={`${t("course.phase")}: ${localized(locale, phase.title_am, phase.title_en)}`}
      actions={<PublishToggle table="lessons" id={lesson.id} published={lesson.published} />}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <LessonForm lesson={lesson} content={content} courseId={course.id} />
        </div>
        <div className="min-w-0">
          <ExercisesEditor lessonId={lesson.id} exercises={exercises} />
          <AssignmentForm lessonId={lesson.id} assignment={(assignmentResult.data as AssignmentRow | null) ?? null} />
          <LessonFiles lessonId={lesson.id} files={(filesResult.data ?? []) as LessonFileRow[]} />
        </div>
      </div>
    </StudioPage>
  );
}
