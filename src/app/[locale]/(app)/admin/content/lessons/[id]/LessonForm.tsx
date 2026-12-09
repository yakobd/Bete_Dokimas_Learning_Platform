"use client";

import { useCallback, useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { BilingualFields } from "@/components/studio/BilingualFields";
import { DeleteButton } from "@/components/studio/StudioControls";
import { YouTubeCheck } from "@/components/studio/YouTubeCheck";
import { lessonFilePaths, must, mustChange, removeStorageFiles, useStudio } from "@/components/studio/useStudio";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormAlert } from "@/components/ui/FormAlert";
import { TextField } from "@/components/ui/TextField";
import type { LessonContentRow, LessonRow } from "@/lib/content/types";
import { formatDuration, parseDuration } from "@/lib/content/validation";
import { parseYouTubeId } from "@/lib/youtube";

export function LessonForm({
  lesson,
  content,
  courseId,
}: {
  lesson: LessonRow;
  content: LessonContentRow | null;
  courseId: string;
}) {
  const router = useRouter();
  const { run, busy, error, t } = useStudio();
  const [title, setTitle] = useState({ am: lesson.title_am, en: lesson.title_en });
  const [videoInput, setVideoInput] = useState(content?.video_id ?? "");
  const [duration, setDuration] = useState(lesson.duration_seconds > 0 ? formatDuration(lesson.duration_seconds) : "");
  const [notes, setNotes] = useState({ am: content?.notes_am ?? "", en: content?.notes_en ?? "" });
  const [problem, setProblem] = useState<"video" | "duration" | null>(null);

  const videoId = videoInput.trim() ? parseYouTubeId(videoInput) : null;
  const videoInvalid = videoInput.trim() !== "" && !videoId;
  const onDuration = useCallback((seconds: number) => setDuration(formatDuration(seconds)), []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (videoInvalid) {
      setProblem("video");
      return;
    }
    const seconds = duration.trim() ? parseDuration(duration) : 0;
    if (seconds === null) {
      setProblem("duration");
      return;
    }
    setProblem(null);
    await run(
      async (supabase) => {
        mustChange(
          await supabase
            .from("lessons")
            .update({ title_am: title.am.trim(), title_en: title.en.trim(), duration_seconds: seconds })
            .eq("id", lesson.id)
            .select("id"),
        );
        must(
          await supabase.from("lesson_content").upsert({
            lesson_id: lesson.id,
            video_id: videoId,
            notes_am: notes.am.trim(),
            notes_en: notes.en.trim(),
          }),
        );
      },
      { success: "studio.toastSaved" },
    );
  }

  return (
    <>
      <Card>
        <form onSubmit={onSubmit}>
          <BilingualFields label={t("studio.title")} name="title" value={title} onChange={setTitle} maxLength={160} />
          <TextField
            label={t("admin.ytUrl")}
            name="video"
            lang="en"
            dir="ltr"
            value={videoInput}
            placeholder="https://youtu.be/…"
            autoComplete="off"
            spellCheck={false}
            hint={videoId ? `${t("studio.videoId")}: ${videoId}` : t("studio.ytHint")}
            error={videoInvalid ? t("admin.badYt") : undefined}
            onChange={(event) => setVideoInput(event.target.value)}
          />
          {videoId ? <YouTubeCheck key={videoId} videoId={videoId} onDuration={onDuration} /> : null}
          <TextField
            label={t("admin.durationL")}
            name="duration"
            lang="en"
            dir="ltr"
            inputMode="numeric"
            value={duration}
            placeholder="15:30"
            hint={t("studio.durationHint")}
            error={problem === "duration" ? t("studio.errDuration") : undefined}
            onChange={(event) => setDuration(event.target.value)}
            className="max-w-[160px]"
          />
          <BilingualFields
            label={t("studio.notes")}
            name="notes"
            value={notes}
            onChange={setNotes}
            rows={8}
            optional
            maxLength={20000}
            hint={t("studio.notesHint")}
          />
          {problem === "video" ? <FormAlert tone="error">{t("admin.badYt")}</FormAlert> : null}
          {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
          <Button type="submit" variant="gold" disabled={busy}>
            {busy ? t("common.pleaseWait") : t("common.save")}
          </Button>
        </form>
      </Card>

      <div className="mt-6">
        <h2 className="text-[1.05rem]">{t("studio.dangerZone")}</h2>
        {lesson.published ? (
          <p className="text-[0.9rem] text-muted">{t("studio.unpublishFirst")}</p>
        ) : (
          <DeleteButton
            label={t("studio.deleteLesson")}
            warning={t("studio.deleteLessonWarning")}
            onDelete={async () => {
              const ok = await run(
                async (supabase) => {
                  const files = await lessonFilePaths(supabase, { lessonId: lesson.id });
                  mustChange(await supabase.from("lessons").delete().eq("id", lesson.id).select("id"));
                  await removeStorageFiles(supabase, "lesson-files", files);
                },
                { success: "studio.toastDeleted", refresh: false },
              );
              if (ok) router.push(`/admin/content/courses/${courseId}`);
              return ok;
            }}
          />
        )}
      </div>
    </>
  );
}
