import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { AuthCard } from "@/components/layout/AuthCard";
import { getPublishedCourses } from "@/lib/access/access";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath } from "@/lib/auth/roles";
import { normalizeInviteCode } from "@/lib/auth/validation";
import { RegisterForm } from "./RegisterForm";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("auth.regTitle") };
}

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ code?: string | string[]; course?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user, query] = await Promise.all([getTranslations(), getCurrentUser(), searchParams]);

  if (user) redirect({ href: homePath(user.roles), locale: locale as Locale });

  // A shared link can carry the partner's code: /am/register?code=ABCD-EFGH
  const code = typeof query.code === "string" ? (normalizeInviteCode(query.code) ?? "") : "";

  // A course page links here with ?course=<slug>: that course is preselected.
  const courses = await getPublishedCourses();
  const courseSlug = typeof query.course === "string" ? query.course : "";
  const initialCourse = courses.find((course) => course.slug === courseSlug)?.id ?? "";

  return (
    <AuthCard title={t("auth.regTitle")} subtitle={t("auth.regSub")}>
      <RegisterForm initialCode={code} courses={courses} initialCourse={initialCourse} />
    </AuthCard>
  );
}
