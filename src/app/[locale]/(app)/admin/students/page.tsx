import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { TeachingBoard, boardTab } from "@/components/teaching/TeachingBoard";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath, isAdminRole } from "@/lib/auth/roles";
import { localized } from "@/lib/content/text";
import { getBoard, getScopeCourses } from "@/lib/teaching/data";
import { CourseFilter } from "./CourseFilter";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("admin.stuTitle") };
}

// Every student's progress, the review queue and questions, for admins, with
// a course filter. Admins also see contact details and may review and reply
// (decision 21).
export default async function StudentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string | string[]; course?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user, query] = await Promise.all([getTranslations(), getCurrentUser(), searchParams]);

  if (!user) return <AccessDenied kind="login" next="/admin/students" />;
  if (!isAdminRole(user.roles)) return <AccessDenied kind="role" homeHref={homePath(user.roles)} />;

  const all = await getScopeCourses(user);
  const selected = all.find((c) => c.id === query.course) ?? null;
  const courses = selected ? [selected] : all;
  const board = await getBoard(courses, true);
  const tab = boardTab(query.tab);

  return (
    <section className="py-7">
      <div className="mx-auto max-w-[1120px] px-[18px]">
        <div className="mb-[18px] flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0">{t("admin.stuTitle")}</h1>
          <CourseFilter
            value={selected?.id ?? ""}
            tab={tab}
            courses={all.map((c) => ({ id: c.id, title: localized(locale, c.title_am, c.title_en) }))}
          />
        </div>
        <TeachingBoard key={selected?.id ?? "all"} board={board} initial={tab} showCourse={!selected} />
      </div>
    </section>
  );
}
