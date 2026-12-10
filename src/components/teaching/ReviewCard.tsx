"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { FileLink } from "@/components/learning/FileLink";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { fieldClasses } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { localized } from "@/lib/content/text";
import { formatDate, type AppLocale } from "@/lib/formatDate";
import { reviewSubmission, type TeachErrorKey } from "@/lib/teaching/actions";
import type { ReviewItem } from "@/lib/teaching/data";

/**
 * One submitted assignment: the prompt, the student's answer and file, and
 * accept or ask for a revision with feedback. A revision needs feedback (the
 * database checks this too).
 */
export function ReviewCard({ item, showCourse }: { item: ReviewItem; showCourse: boolean }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const toast = useToast();
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TeachErrorKey | null>(null);

  async function review(status: "accepted" | "needs_revision") {
    if (status === "needs_revision" && !feedback.trim()) {
      setError("teacher.errFeedback");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await reviewSubmission(item.id, status, feedback.trim() ? feedback : null).catch(() => null);
    setBusy(false);
    if (!result) {
      setError("common.errGeneric");
      return;
    }
    if (!result.ok) {
      setError(result.error);
      if (result.error === "teacher.errReviewed") router.refresh();
      return;
    }
    toast(result.email === "sent" ? t("toast.toastReviewed") : `${t("toast.toastReviewed")} ${t("teacher.emailNotSent")}`);
    router.refresh();
  }

  const name = item.name || t("common.student");

  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Avatar name={name} size="sm" />
        <b className="text-navy">{name}</b>
        <span className="text-[0.82rem] text-muted">
          {showCourse ? `${localized(locale, item.course.title_am, item.course.title_en)} · ` : ""}
          {localized(locale, item.lesson.title_am, item.lesson.title_en)} · {formatDate(item.submittedAt, locale)}
        </span>
        <Badge tone="warn">{t("status.sub_submitted")}</Badge>
      </div>
      {item.prompt ? (
        <p className="m-0 mb-2.5 rounded-xl bg-cream px-3.5 py-2.5 text-[0.88rem] whitespace-pre-line">
          {localized(locale, item.prompt.title_am, item.prompt.title_en)}
        </p>
      ) : null}
      {item.body ? <p className="m-0 mb-2.5 whitespace-pre-line break-words">{item.body}</p> : null}
      {item.filePath ? (
        <div className="mb-2.5">
          <FileLink bucket="submissions" path={item.filePath} name={item.fileName || "file"} />
        </div>
      ) : null}
      <textarea
        className={`${fieldClasses} mt-0`}
        rows={3}
        maxLength={4000}
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        placeholder={t("teacher.feedbackPh")}
        aria-label={t("teacher.feedbackPh")}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="gold" size="sm" disabled={busy} onClick={() => review("accepted")}>
          {busy ? t("common.pleaseWait") : t("teacher.accept")}
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => review("needs_revision")}>
          {t("teacher.needsRev")}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 mb-0 text-[0.88rem] font-medium text-bad">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}
