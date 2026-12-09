// Turns a database error from a content write into a message key.

export type ContentErrorKey =
  | "studio.errSlugTaken"
  | "studio.errInUse"
  | "studio.errVideo"
  | "studio.errOptions"
  | "studio.errAnswer"
  | "studio.errForbidden"
  | "studio.errUpload"
  | "studio.errFileType"
  | "studio.errFileSize"
  | "studio.errImageType"
  | "studio.errImageSize"
  | "common.errOffline"
  | "common.errGeneric";

type DbError = { code?: string; message?: string; name?: string; statusCode?: string | number } | null | undefined;

export function contentErrorKey(error: DbError): ContentErrorKey {
  const code = error?.code ?? "";
  const message = error?.message ?? "";

  if (error?.name === "TypeError" || /failed to fetch|network/i.test(message)) return "common.errOffline";
  // unique_violation: in the studio only slugs are unique by hand.
  if (code === "23505") return "studio.errSlugTaken";
  // foreign_key_violation: something still uses this row (a course uses this type).
  if (code === "23503") return "studio.errInUse";
  if (message.includes("lesson_content_video_id_format")) return "studio.errVideo";
  if (message.includes("exercises_options_shape")) return "studio.errOptions";
  if (message.includes("answer_out_of_range")) return "studio.errAnswer";
  if (code === "42501" || /row-level security|permission denied|unauthorized/i.test(message)) {
    return "studio.errForbidden";
  }
  return "common.errGeneric";
}
