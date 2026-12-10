import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { AuditEntry } from "@/components/audit/AuditEntry";
import { Card } from "@/components/ui/Card";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath, isAdminRole } from "@/lib/auth/roles";
import { getAuditLog } from "@/lib/audit/data";
import { formatDate } from "@/lib/formatDate";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("admin.adminTitle") };
}

type Overview = { students: number; pending: number; courses: number; review: number; open_questions: number };

type TileHref = "/admin/students" | "/admin/requests" | "/admin/content" | { pathname: "/admin/students"; query: { tab: string } };

// Admin overview: counts from admin_overview() (admins only, checked in the
// database), and for the super admin the latest entries of the audit log.
export default async function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user] = await Promise.all([getTranslations(), getCurrentUser()]);

  if (!user) return <AccessDenied kind="login" next="/admin" />;
  if (!isAdminRole(user.roles)) return <AccessDenied kind="role" homeHref={homePath(user.roles)} />;

  const isSuper = user.roles.includes("super_admin");
  const supabase = await createSupabaseServerClient();
  const [{ data, error }, recent] = await Promise.all([
    supabase.rpc("admin_overview"),
    isSuper ? getAuditLog({ limit: 6 }) : Promise.resolve(null),
  ]);
  if (error) throw error;
  const o = data as Overview;

  const tiles: { n: number; label: Parameters<typeof t>[0]; href: TileHref; hot?: boolean }[] = [
    { n: o.students, label: "admin.tStudents", href: "/admin/students" },
    { n: o.pending, label: "admin.tPending", href: "/admin/requests", hot: o.pending > 0 },
    { n: o.courses, label: "admin.tCourses", href: "/admin/content" },
    { n: o.review, label: "admin.tReview", href: { pathname: "/admin/students", query: { tab: "review" } }, hot: o.review > 0 },
    {
      n: o.open_questions,
      label: "admin.tOpenQ",
      href: { pathname: "/admin/students", query: { tab: "questions" } },
      hot: o.open_questions > 0,
    },
  ];

  return (
    <section className="py-7">
      <div className="mx-auto max-w-[1120px] px-[18px]">
        <div className="mb-[18px]">
          <h1 className="mb-1">{t("admin.adminTitle")}</h1>
          <p className="m-0 text-muted">{formatDate(new Date(), locale === "en" ? "en" : "am")}</p>
        </div>

        <div className="mb-[22px] grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
          {tiles.map((tile) => (
            <Link
              key={tile.label}
              href={tile.href}
              className={`block rounded-[14px] border p-4 no-underline ${
                tile.hot ? "border-gold bg-[#fffdf8]" : "border-line bg-white"
              }`}
            >
              <b className="block text-[1.8rem] leading-[1.1] text-navy tabular-nums">{tile.n}</b>
              <span className="text-[0.84rem] text-muted">{t(tile.label)}</span>
            </Link>
          ))}
        </div>

        {recent ? (
          <Card className="max-w-[640px]">
            <div className="mb-1 flex items-center justify-between gap-2">
              <h3 className="m-0">{t("admin.recent")}</h3>
              <Link href="/super/audit" className="text-[0.86rem] font-semibold text-gold-deep">
                {t("common.viewAll")}
              </Link>
            </div>
            {recent.length === 0 ? (
              <p className="m-0 text-muted">{t("super.noAudit")}</p>
            ) : (
              recent.map((entry) => <AuditEntry key={entry.id} entry={entry} compact />)
            )}
          </Card>
        ) : (
          <p className="m-0 text-[0.86rem] text-muted">{t("admin.recentNote")}</p>
        )}
      </div>
    </section>
  );
}
