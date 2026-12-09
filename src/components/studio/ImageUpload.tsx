"use client";

import Image from "next/image";
import { useRef } from "react";
import { FormAlert } from "@/components/ui/FormAlert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { publicMediaUrl } from "@/lib/content/text";
import {
  MEDIA_BUCKET,
  MEDIA_MAX_BYTES,
  MEDIA_TYPES,
  storagePath,
  uploadProblem,
} from "@/lib/content/validation";
import { mustChange, useStudio } from "./useStudio";

/**
 * A cover or photo in the public-media bucket. Uploading saves the new path
 * on the row (`table`.`column`) and then removes the old file.
 */
export function ImageUpload({
  table,
  column,
  rowId,
  folder,
  path,
  label,
  aspect = "aspect-[16/9]",
}: {
  table: "courses" | "instructors";
  column: "cover_path" | "photo_path";
  rowId: string;
  /** Folder inside the bucket, e.g. "courses/<id>". */
  folder: string;
  path: string | null;
  label: string;
  aspect?: string;
}) {
  const { run, busy, error, setError, t } = useStudio();
  const input = useRef<HTMLInputElement>(null);
  const url = publicMediaUrl(path);

  async function replace(file: File | null) {
    const problem = file ? uploadProblem(file, MEDIA_TYPES, MEDIA_MAX_BYTES) : null;
    if (problem) {
      setError(problem === "fileType" ? "studio.errImageType" : "studio.errImageSize");
      return;
    }
    await run(
      async (supabase) => {
        let newPath: string | null = null;
        if (file) {
          newPath = storagePath(folder, file.name);
          const upload = await supabase.storage.from(MEDIA_BUCKET).upload(newPath, file, {
            contentType: file.type,
            cacheControl: "31536000",
          });
          if (upload.error) throw { code: "upload", message: upload.error.message };
        }
        mustChange(await supabase.from(table).update({ [column]: newPath }).eq("id", rowId).select("id"));
        if (path) await supabase.storage.from(MEDIA_BUCKET).remove([path]);
      },
      { success: file ? "studio.toastImageSaved" : "studio.toastImageRemoved" },
    );
    if (input.current) input.current.value = "";
  }

  return (
    <div className="mb-3.5">
      <p className="mb-1.5 text-[0.88rem] font-semibold text-navy">{label}</p>
      <div className={`relative mb-2 w-full max-w-[420px] overflow-hidden rounded-xl border border-line bg-cream ${aspect}`}>
        {url ? (
          <Image src={url} alt="" fill sizes="420px" className="object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-muted">
            <Icon name="upload" className="h-8 w-8" />
          </div>
        )}
      </div>
      {error ? <FormAlert tone="error">{t(error === "common.errGeneric" ? "studio.errUpload" : error)}</FormAlert> : null}
      <div className="flex flex-wrap items-center gap-2">
        <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full bg-navy px-3.5 py-[7px] text-[0.85rem] font-semibold text-white has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-gold/40 ${busy ? "pointer-events-none opacity-50" : ""}`}>
          <Icon name="upload" />
          {busy ? t("common.pleaseWait") : url ? t("studio.replaceImage") : t("studio.uploadImage")}
          <input
            ref={input}
            type="file"
            accept={MEDIA_TYPES.join(",")}
            className="sr-only"
            disabled={busy}
            onChange={(event) => void replace(event.target.files?.[0] ?? null)}
          />
        </label>
        {url ? (
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => void replace(null)}>
            {t("studio.removeImage")}
          </Button>
        ) : null}
      </div>
      <small className="mt-1 block text-[0.8rem] text-muted">{t("studio.imageHint")}</small>
    </div>
  );
}
