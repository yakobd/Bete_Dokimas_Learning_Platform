// Checks and conversions for the content studio. The database enforces the
// same rules (see 0002_content.sql); these give clear messages before saving.

/** Same pattern as the slug check constraints: lowercase words joined by single hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SLUG_MAX_LENGTH = 60;

export function isValidSlug(slug: string): boolean {
  return slug.length > 0 && slug.length <= SLUG_MAX_LENGTH && SLUG_PATTERN.test(slug);
}

/** A slug from an English title: "Before the Wedding!" -> "before-the-wedding". */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, "");
}

/** Seconds as "m:ss", or "h:mm:ss" from one hour up. */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/**
 * "15:30" or "1:02:03" to seconds. Also accepts a plain number of minutes ("15").
 * Returns null for anything else.
 */
export function parseDuration(input: string): number | null {
  const value = input.trim();
  if (/^\d{1,4}$/.test(value)) return Number(value) * 60;
  const parts = value.split(":");
  if (parts.length < 2 || parts.length > 3) return null;
  if (!parts.every((p) => /^\d{1,4}$/.test(p))) return null;
  const nums = parts.map(Number);
  const [h, m, s] = nums.length === 3 ? nums : [0, nums[0], nums[1]];
  if (s > 59 || (nums.length === 3 && m > 59)) return null;
  return h * 3600 + m * 60 + s;
}

/** One point per line, blank lines dropped. */
export function linesToList(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function listToLines(list: readonly string[]): string {
  return list.join("\n");
}

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

export type ExerciseDraft = {
  question_am: string;
  question_en: string;
  options: { am: string; en: string }[];
  correct_index: number | null;
};

export type ExerciseProblem = "question" | "optionCount" | "optionText" | "answer";

/** The first problem with an exercise, or null if it can be saved. */
export function exerciseProblem(draft: ExerciseDraft): ExerciseProblem | null {
  if (!draft.question_am.trim() || !draft.question_en.trim()) return "question";
  if (draft.options.length < MIN_OPTIONS || draft.options.length > MAX_OPTIONS) return "optionCount";
  if (draft.options.some((o) => !o.am.trim() || !o.en.trim())) return "optionText";
  if (draft.correct_index === null || draft.correct_index < 0 || draft.correct_index >= draft.options.length) {
    return "answer";
  }
  return null;
}

// Upload limits. Keep in step with the buckets in 0002_content.sql.
export const MEDIA_BUCKET = "public-media";
export const MEDIA_MAX_BYTES = 5 * 1024 * 1024;
export const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const LESSON_FILES_BUCKET = "lesson-files";
export const LESSON_FILE_MAX_BYTES = 20 * 1024 * 1024;
export const LESSON_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "audio/mpeg",
  "audio/mp4",
] as const;

export type UploadProblem = "fileType" | "fileSize";

export function uploadProblem(
  file: { type: string; size: number },
  allowed: readonly string[],
  maxBytes: number,
): UploadProblem | null {
  if (!allowed.includes(file.type)) return "fileType";
  if (file.size > maxBytes) return "fileSize";
  return null;
}

/**
 * A storage-safe file name: ASCII letters, digits, dot, dash and underscore,
 * keeping the extension. Amharic names become "file" (the original name is
 * still shown, from the database row).
 */
export function safeFileName(fullName: string): string {
  const name = fullName.split(/[\\/]/).pop() ?? "";
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) : "";
  const stem = (dot > 0 ? name.slice(0, dot) : name)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${stem || "file"}${ext ? `.${ext}` : ""}`;
}

/** "<folder>/<random>-<safe name>": unique, so uploads never overwrite each other. */
export function storagePath(folder: string, fileName: string, random: string = randomToken()): string {
  return `${folder}/${random}-${safeFileName(fileName)}`;
}

function randomToken(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 10);
}

/** 1536 -> "1.5 KB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace(/\.0$/, "")} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
}
