import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath, isAdminRole } from "@/lib/auth/roles";
import { formatDate } from "@/lib/formatDate";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("admin.adminTitle") };
}

// Admin overview. The tiles, requests and recent activity arrive with the
// features they count (Phases 2 to 5).
export default async function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user] = await Promise.all([getTranslations(), getCurrentUser()]);

  if (!user) return <AccessDenied kind="login" next="/admin" />;
  if (!isAdminRole(user.roles)) return <AccessDenied kind="role" homeHref={homePath(user.roles)} />;

  return (
    <section className="py-7">
      <div className="mx-auto max-w-[1120px] px-[18px]">
        <div className="mb-[18px]">
          <h1 className="mb-1">{t("admin.adminTitle")}</h1>
          <p className="m-0 text-muted">{formatDate(new Date(), locale === "en" ? "en" : "am")}</p>
        </div>
        <EmptyState>{t("admin.areaSoon")}</EmptyState>
      </div>
    </section>
  );
}
