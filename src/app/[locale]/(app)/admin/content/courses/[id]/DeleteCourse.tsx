"use client";

import { useRouter } from "@/i18n/navigation";
import { DeleteButton } from "@/components/studio/StudioControls";
import { lessonFilePaths, mustChange, removeStorageFiles, useStudio } from "@/components/studio/useStudio";
import type { CourseRow } from "@/lib/content/types";

/**
 * Deleting a course also deletes its phases, lessons, exercises and
 * assignments (the database cascades). Published courses must be
 * unpublished first, so nothing disappears from students by accident.
 */
export function DeleteCourse({ course, lessonCount }: { course: CourseRow; lessonCount: number }) {
  const router = useRouter();
  const { run, t } = useStudio();

  return (
    <div className="mt-6">
      <h2 className="text-[1.05rem]">{t("studio.dangerZone")}</h2>
      {course.published ? (
        <p className="text-[0.9rem] text-muted">{t("studio.unpublishFirst")}</p>
      ) : (
        <DeleteButton
          label={t("studio.deleteCourse")}
          warning={t("studio.deleteCourseWarning", { n: lessonCount })}
          onDelete={async () => {
            const ok = await run(
              async (supabase) => {
                const files = await lessonFilePaths(supabase, { courseId: course.id });
                mustChange(await supabase.from("courses").delete().eq("id", course.id).select("id"));
                await removeStorageFiles(supabase, "lesson-files", files);
                await removeStorageFiles(supabase, "public-media", [course.cover_path]);
              },
              { success: "studio.toastDeleted", refresh: false },
            );
            if (ok) router.push("/admin/content");
            return ok;
          }}
        />
      )}
    </div>
  );
}
