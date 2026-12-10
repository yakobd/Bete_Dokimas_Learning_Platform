import { useLocale, useTranslations } from "next-intl";
import { formatDate, type AppLocale } from "@/lib/formatDate";
import type { AuditItem } from "@/lib/audit/data";

/** One audit entry: the action, who did it, the details and when. */
export function AuditEntry({ entry, compact = false }: { entry: AuditItem; compact?: boolean }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  return (
    <div className={`border-b border-[#f2ede4] last:border-b-0 ${compact ? "py-2 text-[0.86rem]" : "py-3 text-[0.9rem]"}`}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <code className="rounded bg-[#f4efe6] px-1.5 text-[0.8rem] text-navy">{entry.action}</code>
        <span className="font-semibold text-navy">{entry.actor ?? t("super.system")}</span>
      </div>
      {entry.parts.length > 0 ? <div className="mt-0.5 break-words">{entry.parts.join(" · ")}</div> : null}
      <div className="text-[0.76rem] text-muted">{formatDate(entry.at, locale)}</div>
    </div>
  );
}
