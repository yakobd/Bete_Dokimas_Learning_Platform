"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { fieldClasses } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { localized } from "@/lib/content/text";
import { formatDate, type AppLocale } from "@/lib/formatDate";
import { replyQuestion, type TeachErrorKey } from "@/lib/teaching/actions";
import type { QuestionItem } from "@/lib/teaching/data";

/** A student's question with its replies and a reply form. */
export function QuestionCard({ item, showCourse }: { item: QuestionItem; showCourse: boolean }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const toast = useToast();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TeachErrorKey | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    const result = await replyQuestion(item.id, body).catch(() => null);
    setBusy(false);
    if (!result || !result.ok) {
      setError(result ? result.error : "common.errGeneric");
      return;
    }
    setBody("");
    toast(result.email === "sent" ? t("toast.toastReplied") : `${t("toast.toastReplied")} ${t("teacher.emailNotSent")}`);
    router.refresh();
  }

  const name = item.name || t("common.student");
  const answered = item.replies.length > 0;

  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        <Avatar name={name} size="sm" />
        <b className="text-[0.9rem] text-navy">{name}</b>
        <span className="text-[0.8rem] text-muted">{formatDate(item.createdAt, locale)}</span>
        <Badge tone={answered ? "ok" : "warn"}>{t(answered ? "status.q_answered" : "status.q_open")}</Badge>
      </div>
      <p className="m-0 mb-1.5 text-[0.82rem] text-muted">
        {showCourse ? `${localized(locale, item.course.title_am, item.course.title_en)} · ` : ""}
        <Link href={`/lessons/${item.lesson.id}`} className="text-gold-deep">
          {localized(locale, item.lesson.title_am, item.lesson.title_en)}
        </Link>
      </p>
      <p className="m-0 whitespace-pre-line break-words">{item.body}</p>
      {item.replies.map((r) => (
        <div key={r.id} className="mt-2.5 border-l-[3px] border-gold pl-3">
          <b className="text-[0.85rem] text-navy">{r.author_name}</b>{" "}
          <span className="text-[0.8rem] text-muted">{formatDate(r.created_at, locale)}</span>
          <p className="m-0 mt-0.5 whitespace-pre-line break-words">{r.body}</p>
        </div>
      ))}
      <form onSubmit={onSubmit} className="mt-3">
        <textarea
          className={`${fieldClasses} mt-0`}
          rows={2}
          maxLength={4000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("teacher.replyPh")}
          aria-label={t("teacher.replyPh")}
        />
        <div className="mt-2">
          <Button type="submit" variant="gold" size="sm" disabled={busy || !body.trim()}>
            {busy ? t("common.pleaseWait") : t("teacher.reply")}
          </Button>
        </div>
        {error ? (
          <p role="alert" className="mt-2 mb-0 text-[0.88rem] font-medium text-bad">
            {t(error)}
          </p>
        ) : null}
      </form>
    </div>
  );
}
