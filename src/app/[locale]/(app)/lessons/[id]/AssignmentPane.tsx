"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { FileLink } from "@/components/learning/FileLink";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { fieldClasses } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { localized } from "@/lib/content/text";
import { storagePath, uploadProblem } from "@/lib/content/validation";
import { formatDate, type AppLocale } from "@/lib/formatDate";
import type { Submission } from "@/lib/learning/lesson";
import { SUBMISSION_ACCEPT, SUBMISSION_MAX_BYTES, SUBMISSION_TYPES, submissionFolder } from "@/lib/learning/submission";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const STATUS_TONE: Record<Submission["status"], BadgeTone> = {
  submitted: "warn",
  accepted: "ok",
  needs_revision: "bad",
};

type ErrorKey = "lesson.errFileType" | "lesson.errFileSize" | "common.errGeneric" | "common.errOffline";

/**
 * The assignment prompt, the student's submission with its status and any
 * feedback, and the form: for a first submission, or again after the
 * teacher asked for a revision. The status is set by the database only.
 */
export function AssignmentPane({
  lessonId,
  courseId,
  userId,
  prompt,
  submission,
  canSubmit,
  onDone,
}: {
  lessonId: string;
  courseId: string;
  userId: string;
  prompt: { prompt_am: string; prompt_en: string } | null;
  submission: Submission | null;
  canSubmit: boolean;
  onDone: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);

  if (!prompt) return <p className="m-0 text-muted">{t("lesson.noAssign")}</p>;

  const showForm = canSubmit && (!submission || submission.status === "needs_revision");

  function pickFile() {
    const file = fileInput.current?.files?.[0];
    setError(null);
    if (!file) {
      setFileName(null);
      return;
    }
    const problem = uploadProblem(file, SUBMISSION_TYPES, SUBMISSION_MAX_BYTES);
    if (problem) {
      setError(problem === "fileType" ? "lesson.errFileType" : "lesson.errFileSize");
      if (fileInput.current) fileInput.current.value = "";
      setFileName(null);
      return;
    }
    setFileName(file.name);
  }

  function clearFile() {
    if (fileInput.current) fileInput.current.value = "";
    setFileName(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const file = fileInput.current?.files?.[0] ?? null;
    if (!body.trim() && !file) return;
    setBusy(true);
    setError(null);
    const supabase = createSupabaseBrowserClient();
    let newPath: string | null = null;
    try {
      if (file) {
        newPath = storagePath(submissionFolder(courseId, userId, lessonId), file.name);
        const { error: uploadError } = await supabase.storage
          .from("submissions")
          .upload(newPath, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
      }
      const { error: rpcError } = await supabase.rpc("submit_assignment", {
        p_lesson: lessonId,
        p_body: body,
        p_file_path: newPath,
        p_file_name: file?.name ?? null,
      });
      if (rpcError) throw rpcError;
    } catch (caught) {
      console.error(caught);
      if (newPath) await supabase.storage.from("submissions").remove([newPath]);
      const message = (caught as { message?: string })?.message ?? "";
      setError(/failed to fetch|network/i.test(message) ? "common.errOffline" : "common.errGeneric");
      setBusy(false);
      return;
    }
    // The previous version's file is no longer used.
    if (submission?.file_path && submission.file_path !== newPath) {
      await supabase.storage.from("submissions").remove([submission.file_path]);
    }
    setBusy(false);
    setBody("");
    clearFile();
    toast(t("toast.toastSubmitted"));
    onDone();
    router.refresh();
  }

  return (
    <div>
      <p className="mt-0 whitespace-pre-line rounded-xl border-l-4 border-gold bg-[#fcfaf6] px-4 py-3 text-navy">
        {localized(locale, prompt.prompt_am, prompt.prompt_en)}
      </p>

      {submission ? (
        <div className="mb-4 rounded-xl border border-line bg-white p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_TONE[submission.status]}>{t(`status.sub_${submission.status}`)}</Badge>
            <span className="text-[0.82rem] text-muted">{formatDate(submission.submitted_at, locale as AppLocale)}</span>
          </div>
          {submission.body ? <p className="m-0 whitespace-pre-line break-words">{submission.body}</p> : null}
          {submission.file_path ? (
            <div className="mt-2.5">
              <FileLink bucket="submissions" path={submission.file_path} name={submission.file_name || "file"} />
            </div>
          ) : null}
          {submission.feedback ? (
            <div className="mt-3 rounded-xl bg-lavender/40 px-3.5 py-2.5">
              <b className="text-[0.85rem] text-navy">
                {t("lesson.feedbackFrom")}
                {submission.reviewer_name ? ` ${submission.reviewer_name}` : ""}
              </b>
              <p className="m-0 mt-1 whitespace-pre-line">{submission.feedback}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={onSubmit}>
          <textarea
            className={`${fieldClasses} mt-0 min-h-[120px]`}
            rows={5}
            maxLength={10000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t("lesson.assignPh")}
          />
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-gold px-3 py-2 text-[0.88rem] text-navy hover:bg-gold-tint">
              <Icon name="upload" className="text-gold-deep" />
              <span className="max-w-[220px] truncate">{fileName ?? t("lesson.attachFile")}</span>
              <input ref={fileInput} type="file" accept={SUBMISSION_ACCEPT} className="sr-only" onChange={pickFile} />
            </label>
            {fileName ? (
              <button type="button" onClick={clearFile} className="text-[0.85rem] text-bad underline">
                {t("lesson.removeFile")}
              </button>
            ) : null}
          </div>
          {error ? (
            <p role="alert" className="mt-2 mb-0 text-[0.88rem] font-medium text-bad">
              {t(error)}
            </p>
          ) : null}
          <Button type="submit" variant="gold" size="sm" className="mt-3" disabled={busy || (!body.trim() && !fileName)}>
            {busy ? t("common.pleaseWait") : submission ? t("lesson.resubmit") : t("common.submit")}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
