import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { PageHero } from "@/components/catalogue/Catalogue";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { OutlineList } from "@/components/learning/OutlineList";
import { ProgressBar } from "@/components/learning/Progress";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath } from "@/lib/auth/roles";
import { localized } from "@/lib/content/text";
import { isValidSlug } from "@/lib/content/validation";
import { canStudy, getCourseView, getLearnCourseBySlug } from "@/lib/learning/data";
import { coursePercent } from "@/lib/learning/outline";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const course = isValidSlug(slug) ? await getLearnCourseBySlug(slug).catch(() => null) : null;
  return course ? { title: localized(locale, course.title_am, course.title_en) } : {};
}

/** The course outline for someone who may study it: done, open and locked lessons. */
export default async function LearnPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  if (!isValidSlug(slug)) notFound();

  const [t, user] = await Promise.all([getTranslations(), getCurrentUser()]);
  if (!user) return <AccessDenied kind="login" next={`/learn/${slug}`} />;

  const course = await getLearnCourseBySlug(slug);
  if (!course) notFound();
  if (!(await canStudy(course.id))) {
    return <AccessDenied kind="access" backHref={`/courses/${course.slug}`} homeHref={homePath(user.roles)} />;
  }

  const staff = user.roles.length > 0;
  const view = await getCourseView(course, user.id, staff);
  const percent = coursePercent(course.order, view.completed);
  const next = view.next;
  const nextLesson = next ? course.phases.flatMap((p) => p.lessons).find((l) => l.id === next) : null;
  const started = next ? (view.progress.get(next)?.last_position ?? 0) > 0 : false;

  return (
    <>
      <PageHero
        back={staff ? undefined : { href: "/me", label: t("nav.myCourses") }}
        title={localized(locale, course.title_am, course.title_en)}
      >
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[0.9rem]">
          {course.instructor ? <span>{localized(locale, course.instructor.name_am, course.instructor.name_en)}</span> : null}
          <span>{t("course.doneOf", { done: view.completed.size, total: course.order.length })}</span>
        </div>
        <div className="mt-3 max-w-[420px]">
          <ProgressBar percent={percent} />
        </div>
      </PageHero>

      <section className="py-[26px]">
        <div className="mx-auto max-w-[760px] px-[18px]">
          {staff ? <Badge tone="gold" className="mb-3">{t("course.staffPreview")}</Badge> : null}
          {nextLesson ? (
            <div className="mb-[18px]">
              <ButtonLink href={`/lessons/${nextLesson.id}`} variant="gold">
                {t(started ? "course.continue" : "course.start")}: {localized(locale, nextLesson.title_am, nextLesson.title_en)}
              </ButtonLink>
            </div>
          ) : course.order.length > 0 ? (
            <Badge tone="ok" className="mb-4">
              {t("dashboard.allDone")}
            </Badge>
          ) : null}
          <OutlineList course={course} states={view.states} current={next} locale={locale} />
        </div>
      </section>
    </>
  );
}
