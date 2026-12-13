import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { IntroVideoForm } from "@/components/studio/IntroVideoForm";
import { StudioPage, requireAdmin } from "@/components/studio/StudioPage";
import { MoveButtons, PublishToggle } from "@/components/studio/StudioControls";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormAlert } from "@/components/ui/FormAlert";
import { Icon } from "@/components/ui/Icon";
import { courseTypeIcon } from "@/lib/content/icons";
import { localized } from "@/lib/content/text";
import type { CourseRow, CourseTypeRow, InstructorRow } from "@/lib/content/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("admin.contentTitle") };
}

type CourseSummary = Pick<CourseRow, "id" | "type_id" | "instructor_id" | "title_am" | "title_en" | "published" | "position"> & {
  phases: { count: number }[];
  lessons: { count: number }[];
  course_intro_videos: { course_id: string } | null;
};

// The content tree: course type -> instructor's course. Phases and lessons
// are edited on each course's page.
export default async function ContentPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const gate = await requireAdmin("/admin/content");
  if (!gate.user) return gate.denied;

  const t = await getTranslations();
  const supabase = await createSupabaseServerClient();
  const isSuperAdmin = gate.user.roles.includes("super_admin");
  const [typesResult, coursesResult, instructorsResult, siteResult] = await Promise.all([
    supabase.from("course_types").select("*").order("position").order("created_at"),
    supabase
      .from("courses")
      .select("id, type_id, instructor_id, title_am, title_en, published, position, phases(count), lessons(count), course_intro_videos(course_id)")
      .order("position")
      .order("created_at"),
    supabase.from("instructors").select("id, name_am, name_en"),
    // The home page video is the super admin's alone (decision 23).
    isSuperAdmin ? supabase.from("site_settings").select("intro_video_am, intro_video_en").maybeSingle() : null,
  ]);
  const site = siteResult?.data as { intro_video_am: string | null; intro_video_en: string | null } | null | undefined;
  const failed = typesResult.error || coursesResult.error || instructorsResult.error;
  const types = (typesResult.data ?? []) as CourseTypeRow[];
  const courses = (coursesResult.data ?? []) as unknown as CourseSummary[];
  const instructors = new Map(
    ((instructorsResult.data ?? []) as Pick<InstructorRow, "id" | "name_am" | "name_en">[]).map((i) => [i.id, i]),
  );

  const typeIds = types.map((type) => type.id);
  const typePositions = Object.fromEntries(types.map((type) => [type.id, type.position]));

  return (
    <StudioPage
      title={t("admin.contentTitle")}
      subtitle={t("admin.contentSub")}
      actions={
        <>
          <ButtonLink href="/admin/content/instructors" variant="ghost" size="sm">
            <Icon name="users" /> {t("studio.instructors")}
          </ButtonLink>
          <ButtonLink href="/admin/content/types/new" variant="ghost" size="sm">
            + {t("studio.newType")}
          </ButtonLink>
          {types.length > 0 ? (
            <ButtonLink href="/admin/content/courses/new" variant="gold" size="sm">
              + {t("studio.newCourse")}
            </ButtonLink>
          ) : null}
        </>
      }
    >
      {failed ? <FormAlert tone="error">{t("common.errGeneric")}</FormAlert> : null}
      {isSuperAdmin ? (
        <IntroVideoForm target={{ kind: "site" }} initial={{ am: site?.intro_video_am ?? null, en: site?.intro_video_en ?? null }} />
      ) : null}
      {types.length === 0 && !failed ? <EmptyState>{t("studio.noTypes")}</EmptyState> : null}

      {types.map((type, typeIndex) => {
        const typeCourses = courses.filter((course) => course.type_id === type.id);
        const courseIds = typeCourses.map((course) => course.id);
        const coursePositions = Object.fromEntries(typeCourses.map((course) => [course.id, course.position]));
        const typeTitle = localized(locale, type.title_am, type.title_en);

        return (
          <Card key={type.id} className="mb-4">
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <h2 className="m-0 mr-auto flex min-w-0 items-center gap-2 text-[1.15rem]">
                <Icon name={courseTypeIcon(type.icon)} className="text-gold-deep" />
                <span className="break-words">{typeTitle}</span>
              </h2>
              <PublishToggle table="course_types" id={type.id} published={type.published} />
              <MoveButtons table="course_types" ids={typeIds} positions={typePositions} index={typeIndex} label={typeTitle} />
              <ButtonLink href={`/admin/content/types/${type.id}`} variant="ghost" size="sm">
                <Icon name="edit" /> {t("studio.edit")}
              </ButtonLink>
            </div>

            {typeCourses.length === 0 ? (
              <p className="m-0 text-[0.9rem] text-muted">{t("studio.noCoursesInType")}</p>
            ) : (
              <ul className="m-0 list-none divide-y divide-[#f2ede4] p-0">
                {typeCourses.map((course, courseIndex) => {
                  const instructor = instructors.get(course.instructor_id);
                  const title = localized(locale, course.title_am, course.title_en);
                  return (
                    <li key={course.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
                      <Link href={`/admin/content/courses/${course.id}`} className="mr-auto min-w-0 no-underline">
                        <b className="block break-words text-navy">{title}</b>
                        <span className="text-[0.82rem] text-muted">
                          {instructor ? localized(locale, instructor.name_am, instructor.name_en) : ""}
                          {" · "}
                          {course.phases[0]?.count ?? 0} {t("course.phasesN")}
                          {" · "}
                          {course.lessons[0]?.count ?? 0} {t("course.lessonsN")}
                        </span>
                      </Link>
                      <Badge tone={course.published ? "ok" : "mute"}>
                        {course.published ? t("common.published") : t("common.draft")}
                      </Badge>
                      <MoveButtons table="courses" ids={courseIds} positions={coursePositions} index={courseIndex} label={title} />
                      <ButtonLink href={`/admin/content/courses/${course.id}#intro-video`} variant="ghost" size="sm">
                        <Icon name={course.course_intro_videos ? "check" : "play"} />{" "}
                        {t(course.course_intro_videos ? "course.introLabel" : "studio.addIntro")}
                      </ButtonLink>
                      <ButtonLink href={`/admin/content/courses/${course.id}`} variant="ghost" size="sm">
                        <Icon name="edit" /> {t("studio.edit")}
                      </ButtonLink>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        );
      })}
    </StudioPage>
  );
}
