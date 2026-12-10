import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { STATUS_TONE, type AccessStatus } from "@/lib/access/status";

export function StatusBadge({ status, className }: { status: AccessStatus; className?: string }) {
  const t = useTranslations("status");
  return (
    <Badge tone={STATUS_TONE[status]} className={className}>
      {status === "pending" ? <Icon name="hour" /> : null}
      {t(`st_${status}`)}
    </Badge>
  );
}
