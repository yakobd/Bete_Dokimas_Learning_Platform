import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { AuthCard } from "@/components/layout/AuthCard";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("auth.forgotTitle") };
}

export default async function ForgotPasswordPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations();

  return (
    <AuthCard title={t("auth.forgotTitle")} subtitle={t("auth.forgotSub")}>
      <ForgotPasswordForm />
    </AuthCard>
  );
}
