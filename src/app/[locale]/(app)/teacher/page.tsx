import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { TeachingBoard, boardTab } from "@/components/teaching/TeachingBoard";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath } from "@/lib/auth/roles";
import { localized } from "@/lib/content/text";
import { getBoard, getScopeCourses } from "@/lib/teaching/data";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("teacher.teacherTitle") };
}

// Teacher dashboard: only the courses this teacher teaches (the database
// enforces it). Student names only, no contact details (decision 21).
export default async function TeacherPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user, { tab }] = await Promise.all([getTranslations(), getCurrentUser(), searchParams]);

  if (!user) return <AccessDenied kind="login" next="/teacher" />;
  if (!user.roles.includes("teacher")) return <AccessDenied kind="role" homeHref={homePath(user.roles)} />;

  // Teachers who are also admins still see only the courses they teach here.
  const courses = await getScopeCourses({ ...user, roles: ["teacher"] });
  const board = courses.length > 0 ? await getBoard(courses, false) : null;

  return (
    <section className="py-7">
      <div className="mx-auto max-w-[1120px] px-[18px]">
        <h1 className="mb-[18px]">{t("teacher.teacherTitle")}</h1>
        {!board ? (
          <EmptyState>{t("teacher.noTeachCourses")}</EmptyState>
        ) : (
          <>
            <div className="mb-4 flex items-start gap-2 rounded-xl bg-lavender/60 px-3.5 py-2.5 text-[0.88rem] text-navy">
              <Icon name="shield" className="mt-0.5 flex-none" />
              <span>
                {t("teacher.teacherScope")}{" "}
                <b>{courses.map((c) => localized(locale, c.title_am, c.title_en)).join(", ")}</b>
                <small className="mt-0.5 block text-muted">{t("teacher.namesOnly")}</small>
              </span>
            </div>
            <TeachingBoard
              board={board}
              initial={boardTab(tab)}
              showCourse={courses.length > 1}
              beforeProgress={
                <div className="mb-3.5 flex flex-wrap gap-2">
                  {courses.map((c) => (
                    <ButtonLink key={c.id} href={`/learn/${c.slug}`} variant="ghost" size="sm">
                      <Icon name="play" /> {t("course.openLessons")}: {localized(locale, c.title_am, c.title_en)}
                    </ButtonLink>
                  ))}
                </div>
              }
            />
          </>
        )}
      </div>
    </section>
  );
}
