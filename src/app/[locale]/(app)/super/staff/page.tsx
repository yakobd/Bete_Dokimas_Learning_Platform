import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath, isStaffRole, primaryRole, type StaffRole } from "@/lib/auth/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { localized } from "@/lib/content/text";
import { AddStaffForm, DeactivateButton, RoleToggles, TeachesToggles } from "./StaffControls";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("super.staffTitle") };
}

type StaffRow = { id: string; name: string; email: string; roles: StaffRole[] };

// Staff and roles, and which courses each teacher teaches (super admin only).
export default async function StaffPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user] = await Promise.all([getTranslations(), getCurrentUser()]);

  if (!user) return <AccessDenied kind="login" next="/super/staff" />;
  if (!user.roles.includes("super_admin")) return <AccessDenied kind="role" homeHref={homePath(user.roles)} />;

  const supabase = await createSupabaseServerClient();
  const { data: roleRows } = await supabase.from("user_roles").select("user_id, role");
  const byUser = new Map<string, StaffRole[]>();
  for (const row of (roleRows ?? []) as { user_id: string; role: unknown }[]) {
    if (!isStaffRole(row.role)) continue;
    byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row.role]);
  }

  const ids = [...byUser.keys()];
  const { data: profileRows } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", ids)
    : { data: [] };

  const [{ data: courseRows }, { data: teachingRows }] = await Promise.all([
    supabase.from("courses").select("id, title_am, title_en").order("position").order("created_at"),
    supabase.from("course_teachers").select("course_id, user_id"),
  ]);
  const courses = ((courseRows ?? []) as { id: string; title_am: string; title_en: string }[]).map((c) => ({
    id: c.id,
    title: localized(locale, c.title_am, c.title_en),
  }));
  const teaching = new Map<string, string[]>();
  for (const row of (teachingRows ?? []) as { course_id: string; user_id: string }[]) {
    teaching.set(row.user_id, [...(teaching.get(row.user_id) ?? []), row.course_id]);
  }

  const staff: StaffRow[] = ((profileRows ?? []) as { id: string; full_name: string; email: string | null }[])
    .map((p) => ({ id: p.id, name: p.full_name || p.email || "", email: p.email ?? "", roles: byUser.get(p.id) ?? [] }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section className="py-7">
      <div className="mx-auto max-w-[1120px] px-[18px]">
        <div className="mb-[18px]">
          <h1 className="mb-1">{t("super.staffTitle")}</h1>
          <p className="m-0 text-muted">{t("super.staffSub")}</p>
        </div>

        {staff.length === 0 ? (
          <EmptyState>{t("super.noStaff")}</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-[14px] border border-line bg-white">
            <table className="w-full min-w-[720px] border-collapse text-[0.88rem]">
              <thead>
                <tr className="bg-[#fcfaf6] text-left text-[0.74rem] tracking-[0.04em] text-muted uppercase">
                  <th className="border-b border-line px-3.5 py-[11px] font-semibold">{t("common.name")}</th>
                  <th className="border-b border-line px-3.5 py-[11px] font-semibold">{t("super.rolesCol")}</th>
                  <th className="border-b border-line px-3.5 py-[11px] font-semibold">{t("super.teachesCol")}</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((person) => (
                  <tr key={person.id} className="border-b border-[#f2ede4] last:border-b-0">
                    <td className="px-3.5 py-[11px] align-middle">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={person.name} role={primaryRole(person.roles)} size="sm" />
                        <div className="min-w-0">
                          <b className="block leading-tight text-navy">{person.name}</b>
                          <span className="text-[0.8rem] break-all text-muted">{person.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-[11px] align-middle">
                      {person.id === user.id ? (
                        <div>
                          <div className="flex flex-wrap gap-1.5">
                            {person.roles.map((role) => (
                              <Badge key={role} tone="gold">
                                {t(`roles.${role}`)}
                              </Badge>
                            ))}
                          </div>
                          <small className="mt-1 block text-muted">{t("super.selfRole")}</small>
                        </div>
                      ) : (
                        <>
                          <RoleToggles userId={person.id} roles={person.roles} />
                          <DeactivateButton userId={person.id} name={person.name} />
                        </>
                      )}
                    </td>
                    <td className="px-3.5 py-[11px] align-middle">
                      {person.roles.includes("teacher") ? (
                        <TeachesToggles userId={person.id} courses={courses} teaching={teaching.get(person.id) ?? []} />
                      ) : (
                        <span className="text-muted">–</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Card className="mt-5 max-w-[640px]">
          <h3>{t("super.addStaff")}</h3>
          <AddStaffForm />
        </Card>
      </div>
    </section>
  );
}
