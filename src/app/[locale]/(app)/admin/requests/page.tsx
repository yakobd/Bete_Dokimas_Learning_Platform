import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { StatusBadge } from "@/components/access/StatusBadge";
import { requireAdmin } from "@/components/studio/StudioPage";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { getRequestQueue, HISTORY_LIMIT, type QueueCourse, type QueuePerson } from "@/lib/access/queue";
import { localized } from "@/lib/content/text";
import { formatDate, type AppLocale } from "@/lib/formatDate";
import { HistoryButton, PendingButtons } from "./DecideButtons";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("admin.reqTitle") };
}

/**
 * The admin's queue: pending requests grouped by couple and course, then the
 * history of decisions with revoke and re-approve. Every decision is made by
 * decide_access() in the database, which refuses non-admins.
 */
export default async function RequestsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const gate = await requireAdmin("/admin/requests");
  if (gate.denied) return gate.denied;

  const [t, { groups, history }] = await Promise.all([getTranslations(), getRequestQueue()]);
  const appLocale = locale as AppLocale;
  const name = (p: QueuePerson) => p.fullName || p.email || "—";
  const firstName = (p: QueuePerson) => name(p).split(" ")[0];
  const courseLine = (c: QueueCourse) => (
    <>
      {localized(locale, c.title_am, c.title_en)}
      {c.instructor ? (
        <span className="font-medium text-muted"> · {localized(locale, c.instructor.name_am, c.instructor.name_en)}</span>
      ) : null}
    </>
  );

  return (
    <section className="py-7">
      <div className="mx-auto max-w-[1120px] px-[18px]">
        <div className="mb-[18px]">
          <h1 className="mb-1">{t("admin.reqTitle")}</h1>
          <p className="m-0 text-muted">{t("admin.reqSub")}</p>
        </div>

        {groups.length === 0 ? (
          <EmptyState>{t("admin.noPending")}</EmptyState>
        ) : (
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))]">
            {groups.map((group) => (
              <Card key={group.key} className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex flex-none -space-x-2">
                    {group.rows.map((row) => (
                      <Avatar key={row.id} name={name(row.person)} className="ring-2 ring-white" />
                    ))}
                  </div>
                  <div className="min-w-0">
                    <b className="block break-words leading-tight text-navy">
                      {group.rows.map((row) => name(row.person)).join(" & ")}
                    </b>
                    {group.rows.map((row) => (
                      <div key={row.id} className="text-[0.8rem] break-all text-muted">
                        {row.person.email}
                        {row.person.phone ? ` · ${row.person.phone}` : ""}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex items-start gap-1.5 font-semibold text-navy">
                  <Icon name="book" className="mt-[3px] flex-none text-gold-deep" />
                  <span className="min-w-0 break-words">{courseLine(group.course)}</span>
                </div>
                <div className="text-[0.85rem] text-muted">
                  {t("course.requested")}: {formatDate(group.requestedAt, appLocale)}
                </div>
                <PendingButtons requests={group.rows.map((row) => ({ id: row.id, firstName: firstName(row.person) }))} />
              </Card>
            ))}
          </div>
        )}

        <h2 className="mt-[30px]">{t("admin.history")}</h2>
        {history.length === 0 ? (
          <EmptyState>—</EmptyState>
        ) : (
          <>
            <div className="overflow-x-auto rounded-[14px] border border-line bg-white">
              <table className="w-full min-w-[760px] border-collapse text-[0.88rem]">
                <thead>
                  <tr className="bg-[#fcfaf6] text-left text-[0.74rem] tracking-[0.04em] text-muted uppercase">
                    <th className="border-b border-line px-3.5 py-[11px] font-semibold">{t("common.student")}</th>
                    <th className="border-b border-line px-3.5 py-[11px] font-semibold">{t("common.course")}</th>
                    <th className="border-b border-line px-3.5 py-[11px] font-semibold">{t("common.status")}</th>
                    <th className="border-b border-line px-3.5 py-[11px] font-semibold">{t("admin.decidedBy")}</th>
                    <th className="border-b border-line px-3.5 py-[11px] font-semibold">{t("common.date")}</th>
                    <th className="border-b border-line px-3.5 py-[11px] font-semibold">{t("common.action")}</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((row) => (
                    <tr key={row.id} className="border-b border-[#f2ede4] last:border-b-0">
                      <td className="px-3.5 py-[11px] align-middle">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={name(row.person)} size="sm" />
                          <div className="min-w-0">
                            <b className="block leading-tight text-navy">{name(row.person)}</b>
                            <span className="text-[0.8rem] break-all text-muted">{row.person.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-[11px] align-middle">{localized(locale, row.course.title_am, row.course.title_en)}</td>
                      <td className="px-3.5 py-[11px] align-middle">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-3.5 py-[11px] align-middle">{row.decidedBy ? name(row.decidedBy) : "—"}</td>
                      <td className="px-3.5 py-[11px] align-middle text-[0.82rem]">
                        {row.decidedAt ? formatDate(row.decidedAt, appLocale) : "—"}
                      </td>
                      <td className="px-3.5 py-[11px] align-middle">
                        {row.status !== "pending" ? <HistoryButton id={row.id} status={row.status} /> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {history.length >= HISTORY_LIMIT ? (
              <p className="mt-2 text-[0.85rem] text-muted">{t("admin.historyNote", { n: HISTORY_LIMIT })}</p>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
