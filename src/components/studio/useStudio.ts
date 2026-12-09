"use client";

import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useRouter } from "@/i18n/navigation";
import { useToast } from "@/components/ui/Toast";
import { contentErrorKey, type ContentErrorKey } from "@/lib/content/errors";
import type { OrderedTable } from "@/lib/content/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Result<T> = { data: T; error: unknown };

/** Throws the Supabase error, if any, so `run` can show it. */
export function must<T>(result: Result<T>): T {
  if (result.error) throw result.error;
  return result.data;
}

/**
 * For updates and deletes: Row Level Security skips rows silently, so zero
 * rows changed means "not allowed". Use with `.select("id")`.
 */
export function mustChange<T>(result: Result<T[] | null>): T[] {
  const rows = must(result);
  if (!rows || rows.length === 0) throw { code: "42501", message: "no rows changed" };
  return rows;
}

/** Saves `ids` in this order (position 0, 1, 2 ...), changing only what moved. */
export async function savePositions(
  supabase: SupabaseClient,
  table: OrderedTable,
  ids: string[],
  current: Record<string, number>,
) {
  const changes = ids.map((id, position) => ({ id, position })).filter(({ id, position }) => current[id] !== position);
  const results = await Promise.all(
    changes.map(({ id, position }) => supabase.from(table).update({ position }).eq("id", id).select("id")),
  );
  for (const result of results) mustChange(result);
}

/**
 * Runs a content write as the signed-in admin, then shows a toast and
 * reloads the page data. Errors become a message key for <FormAlert>.
 */
export function useStudio() {
  const t = useTranslations();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ContentErrorKey | null>(null);

  const run = useCallback(
    async (
      action: (supabase: SupabaseClient) => Promise<void>,
      options: { success?: Parameters<typeof t>[0]; refresh?: boolean } = {},
    ): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        await action(createSupabaseBrowserClient());
      } catch (caught) {
        console.error(caught);
        setError(contentErrorKey(caught as Parameters<typeof contentErrorKey>[0]));
        setBusy(false);
        return false;
      }
      setBusy(false);
      if (options.success) toast(t(options.success));
      if (options.refresh !== false) router.refresh();
      return true;
    },
    [router, t, toast],
  );

  return { run, busy, error, setError, t };
}

/**
 * Storage paths of the lesson files under a course, phase or lesson. Read
 * them before deleting the rows: the database removes the rows by cascade,
 * but the files in storage must be removed separately.
 */
export async function lessonFilePaths(
  supabase: SupabaseClient,
  scope: { courseId: string } | { phaseId: string } | { lessonId: string },
): Promise<string[]> {
  const query = supabase.from("lesson_files").select("storage_path, lessons!inner(course_id, phase_id)");
  const filtered =
    "courseId" in scope
      ? query.eq("lessons.course_id", scope.courseId)
      : "phaseId" in scope
        ? query.eq("lessons.phase_id", scope.phaseId)
        : query.eq("lesson_id", scope.lessonId);
  const rows = must(await filtered) as { storage_path: string }[] | null;
  return (rows ?? []).map((row) => row.storage_path);
}

/** Best effort: a file left behind in storage is harmless (nobody can reach it without its row). */
export async function removeStorageFiles(supabase: SupabaseClient, bucket: string, paths: (string | null)[]) {
  const list = paths.filter((path): path is string => Boolean(path));
  if (list.length > 0) await supabase.storage.from(bucket).remove(list);
}
