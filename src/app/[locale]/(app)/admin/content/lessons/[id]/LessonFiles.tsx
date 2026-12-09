"use client";

import { useRef, useState } from "react";
import { DeleteButton, MoveButtons } from "@/components/studio/StudioControls";
import { must, mustChange, useStudio } from "@/components/studio/useStudio";
import { FormAlert } from "@/components/ui/FormAlert";
import { Icon } from "@/components/ui/Icon";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { LessonFileRow } from "@/lib/content/types";
import {
  formatBytes,
  LESSON_FILE_MAX_BYTES,
  LESSON_FILE_TYPES,
  LESSON_FILES_BUCKET,
  storagePath,
  uploadProblem,
} from "@/lib/content/validation";

/**
 * Attachments in the private lesson-files bucket, under "<lesson id>/".
 * Storage only lets someone open them if they may read this lesson.
 */
export function LessonFiles({ lessonId, files }: { lessonId: string; files: LessonFileRow[] }) {
  const { run, busy, error, setError, t } = useStudio();
  const input = useRef<HTMLInputElement>(null);
  const [openError, setOpenError] = useState(false);
  const ids = files.map((file) => file.id);
  const positions = Object.fromEntries(files.map((file) => [file.id, file.position]));
  const nextPosition = files.reduce((max, file) => Math.max(max, file.position + 1), 0);

  async function upload(file: File) {
    const problem = uploadProblem(file, LESSON_FILE_TYPES, LESSON_FILE_MAX_BYTES);
    if (problem) {
      setError(problem === "fileType" ? "studio.errFileType" : "studio.errFileSize");
      return;
    }
    await run(
      async (supabase) => {
        const path = storagePath(lessonId, file.name);
        const result = await supabase.storage.from(LESSON_FILES_BUCKET).upload(path, file, { contentType: file.type });
        if (result.error) throw { code: "upload", message: result.error.message };
        const insert = await supabase.from("lesson_files").insert({
          lesson_id: lessonId,
          name: file.name.slice(0, 200),
          storage_path: path,
          size_bytes: file.size,
          mime_type: file.type,
          position: nextPosition,
        });
        if (insert.error) {
          await supabase.storage.from(LESSON_FILES_BUCKET).remove([path]);
          throw insert.error;
        }
      },
      { success: "studio.toastFileAdded" },
    );
    if (input.current) input.current.value = "";
  }

  /** Opens the file with a link that works for one minute. */
  async function open(file: LessonFileRow) {
    setOpenError(false);
    const { data, error: signError } = await createSupabaseBrowserClient()
      .storage.from(LESSON_FILES_BUCKET)
      .createSignedUrl(file.storage_path, 60);
    if (signError || !data) {
      setOpenError(true);
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <section className="mb-6">
      <h2 className="text-[1.1rem]">{t("lesson.attachments")}</h2>
      {files.length === 0 ? <p className="text-[0.9rem] text-muted">{t("studio.noFiles")}</p> : null}
      <ul className="m-0 mb-3 list-none space-y-2 p-0">
        {files.map((file, index) => (
          <li key={file.id} className="rounded-xl border border-line bg-white p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void open(file)}
                className="mr-auto flex min-w-0 basis-[180px] grow cursor-pointer items-start gap-2 border-0 bg-transparent p-0 text-left font-semibold text-navy"
              >
                <Icon name="file" className="mt-[3px] text-gold-deep" />
                <span className="min-w-0 break-all">
                  {file.name}
                  {file.size_bytes ? <small className="block font-normal text-muted">{formatBytes(file.size_bytes)}</small> : null}
                </span>
              </button>
              <MoveButtons table="lesson_files" ids={ids} positions={positions} index={index} label={file.name} />
            </div>
            <div className="mt-2">
              <DeleteButton
                label={t("studio.deleteFile")}
                onDelete={() =>
                  run(
                    async (supabase) => {
                      mustChange(await supabase.from("lesson_files").delete().eq("id", file.id).select("id"));
                      must(await supabase.storage.from(LESSON_FILES_BUCKET).remove([file.storage_path]));
                    },
                    { success: "studio.toastDeleted" },
                  )
                }
              />
            </div>
          </li>
        ))}
      </ul>
      {openError ? <FormAlert tone="error">{t("common.errGeneric")}</FormAlert> : null}
      {error ? <FormAlert tone="error">{t(error === "common.errGeneric" ? "studio.errUpload" : error)}</FormAlert> : null}
      <label
        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-line bg-white px-3.5 py-[7px] text-[0.85rem] font-semibold text-navy has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-gold/40 ${busy ? "pointer-events-none opacity-50" : ""}`}
      >
        <Icon name="upload" />
        {busy ? t("common.pleaseWait") : t("studio.addFile")}
        <input
          ref={input}
          type="file"
          accept={LESSON_FILE_TYPES.join(",")}
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
      </label>
      <small className="mt-1 block text-[0.8rem] text-muted">{t("studio.fileHint")}</small>
    </section>
  );
}
