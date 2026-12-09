import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { AuthCard } from "@/components/layout/AuthCard";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath, safeNextPath } from "@/lib/auth/roles";
import { LoginForm } from "./LoginForm";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("auth.loginTitle") };
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user, query] = await Promise.all([getTranslations(), getCurrentUser(), searchParams]);
  const next = safeNextPath(typeof query.next === "string" ? query.next : null);

  if (user) redirect({ href: next ?? homePath(user.roles), locale: locale as Locale });

  return (
    <AuthCard title={t("auth.loginTitle")}>
      <LoginForm next={next} />
    </AuthCard>
  );
}
