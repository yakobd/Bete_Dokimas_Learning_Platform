"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { fieldClasses } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { formatDate, type AppLocale } from "@/lib/formatDate";
import type { Question } from "@/lib/learning/lesson";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/**
 * Questions about the lesson, seen by the asker, their partner, the course
 * teacher and admins (the database decides). Replies arrive in Phase 5.
 */
export function QuestionsPane({
  lessonId,
  questions,
  canAsk,
}: {
  lessonId: string;
  questions: Question[];
  canAsk: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const toast = useToast();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(false);
    const { error: rpcError } = await createSupabaseBrowserClient().rpc("ask_question", { p_lesson: lessonId, p_body: body });
    setBusy(false);
    if (rpcError) {
      console.error(rpcError);
      setError(true);
      return;
    }
    setBody("");
    toast(t("toast.toastAsked"));
    router.refresh();
  }

  return (
    <div>
      {canAsk ? (
        <form onSubmit={onSubmit} className="mb-5">
          <textarea
            className={`${fieldClasses} mt-0`}
            rows={3}
            maxLength={2000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t("lesson.askPh")}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[0.82rem] text-muted">{t("lesson.qVis")}</span>
            <Button type="submit" size="sm" disabled={busy || !body.trim()}>
              {busy ? t("common.pleaseWait") : t("lesson.ask")}
            </Button>
          </div>
          {error ? (
            <p role="alert" className="mt-2 mb-0 text-[0.88rem] font-medium text-bad">
              {t("common.errGeneric")}
            </p>
          ) : null}
        </form>
      ) : null}

      {questions.length === 0 ? (
        <p className="m-0 text-muted">{t("lesson.noQ")}</p>
      ) : (
        <ul className="m-0 list-none space-y-3 p-0">
          {questions.map((q) => (
            <li key={q.id} className="rounded-xl border border-line bg-white p-3.5">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <Avatar name={q.author || t("common.student")} size="sm" />
                <b className="text-[0.9rem] text-navy">{q.author || t("common.student")}</b>
                <span className="text-[0.8rem] text-muted">{formatDate(q.created_at, locale)}</span>
                <Badge tone={q.replies.length > 0 ? "ok" : "warn"}>{t(q.replies.length > 0 ? "status.q_answered" : "status.q_open")}</Badge>
              </div>
              <p className="m-0 whitespace-pre-line break-words">{q.body}</p>
              {q.replies.map((r) => (
                <div key={r.id} className="mt-2.5 border-l-[3px] border-gold pl-3">
                  <b className="text-[0.85rem] text-navy">{r.author_name}</b>{" "}
                  <span className="text-[0.8rem] text-muted">{formatDate(r.created_at, locale)}</span>
                  <p className="m-0 mt-0.5 whitespace-pre-line break-words">{r.body}</p>
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
