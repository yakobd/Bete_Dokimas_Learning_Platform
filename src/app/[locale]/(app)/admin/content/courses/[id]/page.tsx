import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { ImageUpload } from "@/components/studio/ImageUpload";
import { IntroVideoForm } from "@/components/studio/IntroVideoForm";
import { StudioPage, requireAdmin } from "@/components/studio/StudioPage";
import { PublishToggle } from "@/components/studio/StudioControls";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { localized } from "@/lib/content/text";
import type { CourseRow, CourseTypeRow, InstructorRow, LessonRow, PhaseRow } from "@/lib/content/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CourseForm } from "./CourseForm";
import { DeleteCourse } from "./DeleteCourse";
import { OutlineEditor, type OutlineLesson, type OutlinePhase } from "./OutlineEditor";

type Params = Promise<{ locale: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("common.course") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LessonWithExtras = Omit<LessonRow, "course_id"> & {
  lesson_content: { video_id: string | null } | null;
  exercises: { count: number }[];
  assignments: { lesson_id: string } | null;
};

/** Create (id "new") or edit a course, its phases and its lessons. */
export default async function CoursePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ type?: string }>;
}) {
  const { locale, id } = await params;
  const { type: presetType } = await searchParams;
  setRequestLocale(locale as Locale);
  const gate = await requireAdmin(`/admin/content/courses/${id}`);
  if (gate.denied) return gate.denied;
  const t = await getTranslations();
  const supabase = await createSupabaseServerClient();

  const [typesResult, instructorsResult] = await Promise.all([
    supabase.from("course_types").select("id, title_am, title_en").order("position"),
    supabase.from("instructors").select("id, name_am, name_en").order("created_at"),
  ]);
  const types = (typesResult.data ?? []) as Pick<CourseTypeRow, "id" | "title_am" | "title_en">[];
  const instructors = (instructorsResult.data ?? []) as Pick<InstructorRow, "id" | "name_am" | "name_en">[];

  if (id === "new") {
    if (types.length === 0 || instructors.length === 0) {
      return (
        <StudioPage crumbs={[{ href: "/admin/content/courses/new", label: t("studio.newCourse") }]} title={t("studio.newCourse")}>
          <EmptyState>{t("studio.needTypeAndInstructor")}</EmptyState>
          <div className="flex flex-wrap justify-center gap-2">
            {types.length === 0 ? (
              <ButtonLink href="/admin/content/types/new" size="sm">+ {t("studio.newType")}</ButtonLink>
            ) : null}
            {instructors.length === 0 ? (
              <ButtonLink href="/admin/content/instructors/new" size="sm">+ {t("studio.newInstructor")}</ButtonLink>
            ) : null}
          </div>
        </StudioPage>
      );
    }
    const { data } = await supabase.from("courses").select("position").order("position", { ascending: false }).limit(1);
    const nextPosition = ((data?.[0]?.position as number | undefined) ?? -1) + 1;
    return (
      <StudioPage crumbs={[{ href: "/admin/content/courses/new", label: t("studio.newCourse") }]} title={t("studio.newCourse")}>
        <CourseForm
          course={null}
          types={types}
          instructors={instructors}
          nextPosition={nextPosition}
          presetType={types.some((type) => type.id === presetType) ? presetType : undefined}
        />
      </StudioPage>
    );
  }

  if (!UUID.test(id)) notFound();
  const [courseResult, phasesResult, lessonsResult, introResult] = await Promise.all([
    supabase.from("courses").select("*").eq("id", id).maybeSingle(),
    supabase.from("phases").select("*").eq("course_id", id).order("position").order("created_at"),
    supabase
      .from("lessons")
      .select("id, phase_id, title_am, title_en, duration_seconds, position, published, lesson_content(video_id), exercises(count), assignments(lesson_id)")
      .eq("course_id", id)
      .order("position")
      .order("created_at"),
    supabase.from("course_intro_videos").select("video_am, video_en").eq("course_id", id).maybeSingle(),
  ]);
  if (!courseResult.data) notFound();
  const intro = introResult.data as { video_am: string | null; video_en: string | null } | null;
  const course = courseResult.data as CourseRow;
  const lessons = (lessonsResult.data ?? []) as unknown as LessonWithExtras[];

  const phases: OutlinePhase[] = ((phasesResult.data ?? []) as PhaseRow[]).map((phase) => ({
    id: phase.id,
    title_am: phase.title_am,
    title_en: phase.title_en,
    position: phase.position,
    lessons: lessons
      .filter((lesson) => lesson.phase_id === phase.id)
      .map(
        (lesson): OutlineLesson => ({
          id: lesson.id,
          title_am: lesson.title_am,
          title_en: lesson.title_en,
          duration_seconds: lesson.duration_seconds,
          position: lesson.position,
          published: lesson.published,
          hasVideo: Boolean(lesson.lesson_content?.video_id),
          exercises: lesson.exercises[0]?.count ?? 0,
          hasAssignment: Boolean(lesson.assignments),
        }),
      ),
  }));

  const title = localized(locale, course.title_am, course.title_en);

  return (
    <StudioPage
      crumbs={[{ href: `/admin/content/courses/${id}`, label: title }]}
      title={title}
      actions={
        <>
          <PublishToggle table="courses" id={course.id} published={course.published} />
          <ButtonLink href={`/courses/${course.slug}`} variant="ghost" size="sm" target="_blank">
            <Icon name="globe" /> {t("studio.viewPublic")}
          </ButtonLink>
        </>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <h2 className="text-[1.1rem]">{t("studio.outline")}</h2>
          <OutlineEditor courseId={course.id} phases={phases} />
        </div>
        <div className="min-w-0">
          <h2 className="text-[1.1rem]">{t("studio.details")}</h2>
          <Card className="mb-4">
            <ImageUpload
              table="courses"
              column="cover_path"
              rowId={course.id}
              folder={`courses/${course.id}`}
              path={course.cover_path}
              label={t("studio.cover")}
            />
          </Card>
          {/* Linked from the content list and the course page; the margin clears the sticky header. */}
          <div id="intro-video" className="scroll-mt-[150px] md:scroll-mt-[100px]">
            <IntroVideoForm
              target={{ kind: "course", courseId: course.id }}
              initial={{ am: intro?.video_am ?? null, en: intro?.video_en ?? null }}
            />
          </div>
          <CourseForm course={course} types={types} instructors={instructors} nextPosition={course.position} />
          <DeleteCourse course={course} lessonCount={lessons.length} />
        </div>
      </div>
    </StudioPage>
  );
}
