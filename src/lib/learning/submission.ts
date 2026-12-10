// Assignment files: the same limits as the "submissions" bucket in 0005.

export const SUBMISSION_MAX_BYTES = 10 * 1024 * 1024;

export const SUBMISSION_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export const SUBMISSION_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.docx";

/** "<course>/<user>/<lesson>": the only folder a student may upload to. */
export function submissionFolder(courseId: string, userId: string, lessonId: string): string {
  return `${courseId}/${userId}/${lessonId}`;
}
