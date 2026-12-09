import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath } from "@/lib/auth/roles";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("teacher.teacherTitle") };
}

// Teacher dashboard. Courses are assigned in Phase 2; progress, reviews and
// questions arrive in Phase 5.
export default async function TeacherPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user] = await Promise.all([getTranslations(), getCurrentUser()]);

  if (!user) return <AccessDenied kind="login" next="/teacher" />;
  if (!user.roles.includes("teacher")) return <AccessDenied kind="role" homeHref={homePath(user.roles)} />;

  return (
    <section className="py-7">
      <div className="mx-auto max-w-[1120px] px-[18px]">
        <h1>{t("teacher.teacherTitle")}</h1>
        <EmptyState>{t("teacher.noTeachCourses")}</EmptyState>
      </div>
    </section>
  );
}
