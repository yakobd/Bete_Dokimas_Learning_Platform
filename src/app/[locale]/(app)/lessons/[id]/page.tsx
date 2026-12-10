import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { FileLink } from "@/components/learning/FileLink";
import { OutlineList } from "@/components/learning/OutlineList";
import { ProgressBar } from "@/components/learning/Progress";
import { Badge } from "@/components/ui/Badge";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath } from "@/lib/auth/roles";
import { localized } from "@/lib/content/text";
import { canStudy, getCourseView, getLearnCourseById } from "@/lib/learning/data";
import { getLessonPage } from "@/lib/learning/lesson";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { coursePercent } from "@/lib/learning/outline";
import { LessonView } from "./LessonView";

type Params = Promise<{ locale: string; id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, id } = await params;
  if (!UUID.test(id)) return {};
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("lessons").select("title_am, title_en").eq("id", id).maybeSingle();
  return data ? { title: localized(locale, data.title_am, data.title_en) } : {};
}

/**
 * One lesson: video, requirements, tabs and the outline. The database gives
 * the gated parts only when the lesson is open to this person; the checks
 * below only choose which screen to show.
 */
export default async function LessonRoute({ params }: { params: Params }) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!UUID.test(id)) notFound();

  const [t, user] = await Promise.all([getTranslations(), getCurrentUser()]);
  if (!user) return <AccessDenied kind="login" next={`/lessons/${id}`} />;

  const page = await getLessonPage(id, user.id);
  if (!page) notFound();
  const course = await getLearnCourseById(page.lesson.course_id);
  if (!course) notFound();
  if (!(await canStudy(course.id))) {
    return <AccessDenied kind="access" backHref={`/courses/${course.slug}`} homeHref={homePath(user.roles)} />;
  }

  const staff = user.roles.length > 0;
  const index = course.order.indexOf(id);
  // Draft lessons are not part of the learning path.
  if (index === -1) notFound();
  const view = await getCourseView(course, user.id, staff);
  if (view.states[id] === "locked") return <AccessDenied kind="locked" backHref={`/learn/${course.slug}`} />;

  const phaseIndex = course.phases.findIndex((p) => p.lessons.some((l) => l.id === id));
  const phase = course.phases[phaseIndex];
  const row = view.progress.get(id);
  const notesText = page.content ? localized(locale, page.content.notes_am, page.content.notes_en) : "";

  const notes = (
    <div>
      {notesText ? (
        <div className="whitespace-pre-line break-words">{notesText}</div>
      ) : (
        <p className="m-0 text-muted">—</p>
      )}
      {page.files.length > 0 ? (
        <>
          <h3 className="mt-5 mb-2 text-[1rem]">{t("lesson.attachments")}</h3>
          <div className="flex flex-wrap gap-2">
            {page.files.map((file) => (
              <FileLink key={file.id} bucket="lesson-files" path={file.storage_path} name={file.name} size={file.size_bytes} />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );

  return (
    <section className="py-[22px]">
      <div className="mx-auto max-w-[1120px] px-[18px]">
        <div className="mb-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.88rem] text-muted">
          <Link href={`/learn/${course.slug}`} className="break-words">
            {localized(locale, course.title_am, course.title_en)}
          </Link>
          <span>/</span>
          <span className="break-words">
            {t("course.phase")} {phaseIndex + 1}: {phase ? localized(locale, phase.title_am, phase.title_en) : ""}
          </span>
          {staff ? <Badge tone="gold">{t("course.staffPreview")}</Badge> : null}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <h1 className="mb-3 break-words text-[clamp(1.3rem,3.6vw,1.9rem)]">
              {localized(locale, page.lesson.title_am, page.lesson.title_en)}
            </h1>
            <LessonView
              page={page}
              userId={user.id}
              initialProgress={{
                watched: row?.watched_seconds ?? 0,
                duration: row?.video_duration || page.lesson.duration_seconds,
                position: row?.last_position ?? 0,
                completed: Boolean(row?.completed_at),
              }}
              nextAfterThis={course.order[index + 1] ?? null}
              notes={notes}
              isStudent={!staff}
            />
          </div>

          <aside className="min-w-0">
            <h3 className="mb-2">{t("course.outline")}</h3>
            <ProgressBar percent={coursePercent(course.order, view.completed)} className="mb-3" />
            <OutlineList course={course} states={view.states} current={id} locale={locale} compact />
          </aside>
        </div>
      </div>
    </section>
  );
}
