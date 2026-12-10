import { useLocale, useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/learning/Progress";
import { localized } from "@/lib/content/text";
import { formatDate, type AppLocale } from "@/lib/formatDate";
import type { ProgressItem } from "@/lib/teaching/data";

const th = "border-b border-line px-3.5 py-[11px] font-semibold";
const td = "px-3.5 py-[11px] align-middle";

/** One row per approved student per course, as in the prototype. */
export function ProgressTable({ rows, showCourse }: { rows: ProgressItem[]; showCourse: boolean }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;

  if (rows.length === 0) return <EmptyState>{t("admin.noStudents")}</EmptyState>;

  return (
    <div className="overflow-x-auto rounded-[14px] border border-line bg-white">
      <table className="w-full min-w-[760px] border-collapse text-[0.88rem]">
        <thead>
          <tr className="bg-[#fcfaf6] text-left text-[0.74rem] tracking-[0.04em] text-muted uppercase">
            <th className={th}>{t("common.student")}</th>
            <th className={th}>{t("common.couple")}</th>
            {showCourse ? <th className={th}>{t("common.course")}</th> : null}
            <th className={th}>{t("common.progress")}</th>
            <th className={th}>{t("admin.currentLesson")}</th>
            <th className={th}>{t("admin.assignments")}</th>
            <th className={th}>{t("admin.lastActive")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.course.id}:${row.userId}`} className="border-b border-[#f2ede4] last:border-b-0">
              <td className={td}>
                <div className="flex items-center gap-2.5">
                  <Avatar name={row.name || t("common.student")} size="sm" />
                  <div className="min-w-0">
                    <b className="block leading-tight text-navy">{row.name || t("common.student")}</b>
                    {row.email ? <span className="block text-[0.8rem] break-all text-muted">{row.email}</span> : null}
                    {row.phone ? <span className="block text-[0.8rem] text-muted">{row.phone}</span> : null}
                  </div>
                </div>
              </td>
              <td className={`${td} text-[0.84rem]`}>{row.partner ?? <span className="text-muted">–</span>}</td>
              {showCourse ? <td className={`${td} text-[0.84rem]`}>{localized(locale, row.course.title_am, row.course.title_en)}</td> : null}
              <td className={`${td} min-w-[130px]`}>
                <div className="flex items-center gap-2">
                  <ProgressBar percent={row.percent} />
                  <span className="text-[0.82rem] tabular-nums">{row.percent}%</span>
                </div>
              </td>
              <td className={`${td} text-[0.84rem]`}>
                {row.finished ? (
                  <Badge tone="ok">{t("teacher.courseDone")}</Badge>
                ) : row.current ? (
                  localized(locale, row.current.title_am, row.current.title_en)
                ) : (
                  <span className="text-muted">–</span>
                )}
              </td>
              <td className={`${td} text-[0.84rem] whitespace-nowrap`}>
                <span>
                  {row.accepted} {t("teacher.accepted")}
                </span>
                {row.waiting > 0 ? (
                  <span className="block font-semibold text-warn">
                    {row.waiting} {t("teacher.waiting")}
                  </span>
                ) : null}
              </td>
              <td className={`${td} text-[0.82rem]`}>
                {row.lastActive ? formatDate(row.lastActive, locale) : <span className="text-muted">–</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
