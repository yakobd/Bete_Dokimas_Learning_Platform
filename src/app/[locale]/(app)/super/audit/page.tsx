import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { AuditEntry } from "@/components/audit/AuditEntry";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { fieldClasses } from "@/components/ui/TextField";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath } from "@/lib/auth/roles";
import { AUDIT_CATEGORIES, getAuditLog, isAuditCategory } from "@/lib/audit/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("super.auditTitle") };
}

const LIMIT = 200;

// The audit log (super admin only; the database returns nothing to anyone
// else). Filters by kind of activity and by staff member, newest first.
export default async function AuditPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ kind?: string | string[]; actor?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user, query] = await Promise.all([getTranslations(), getCurrentUser(), searchParams]);

  if (!user) return <AccessDenied kind="login" next="/super/audit" />;
  if (!user.roles.includes("super_admin")) return <AccessDenied kind="role" homeHref={homePath(user.roles)} />;

  const kind = isAuditCategory(query.kind) ? query.kind : null;
  const actor = typeof query.actor === "string" ? query.actor : "";

  // Staff members to filter by (students' own actions show under "Anyone").
  const supabase = await createSupabaseServerClient();
  const { data: roleRows } = await supabase.from("user_roles").select("user_id");
  const staffIds = [...new Set((roleRows ?? []).map((r) => r.user_id as string))];
  const { data: staffRows } = staffIds.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", staffIds)
    : { data: [] };
  const staff = ((staffRows ?? []) as { id: string; full_name: string; email: string | null }[])
    .map((p) => ({ id: p.id, name: p.full_name || p.email || "" }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const entries = await getAuditLog({ limit: LIMIT, category: kind, actor: actor || null });

  return (
    <section className="py-7">
      <div className="mx-auto max-w-[1120px] px-[18px]">
        <div className="mb-[18px]">
          <h1 className="mb-1">{t("super.auditTitle")}</h1>
          <p className="m-0 text-muted">{t("super.auditSub")}</p>
        </div>

        <form method="get" className="mb-4 flex flex-wrap items-end gap-2">
          <select name="kind" defaultValue={kind ?? ""} aria-label={t("super.auditAll")} className={`${fieldClasses} mt-0 w-auto max-w-full`}>
            <option value="">{t("super.auditAll")}</option>
            {AUDIT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`super.audit_${c}`)}
              </option>
            ))}
          </select>
          <select name="actor" defaultValue={actor} aria-label={t("super.actor")} className={`${fieldClasses} mt-0 w-auto max-w-full`}>
            <option value="">{t("super.anyone")}</option>
            {staff.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="ghost" size="sm">
            {t("super.filter")}
          </Button>
        </form>

        {entries.length === 0 ? (
          <EmptyState>{t("super.noAudit")}</EmptyState>
        ) : (
          <div className="rounded-[14px] border border-line bg-white px-4">
            {entries.map((entry) => (
              <AuditEntry key={entry.id} entry={entry} />
            ))}
          </div>
        )}
        {entries.length === LIMIT ? <p className="mt-3 text-[0.84rem] text-muted">{t("super.auditLimit", { n: LIMIT })}</p> : null}
      </div>
    </section>
  );
}
