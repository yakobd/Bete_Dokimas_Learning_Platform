"use server";

import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Self-service account deletion (decision 22). Runs as the signed-in person:
//   1. their uploaded submission files are removed (the storage rules let
//      people delete only files in their own folders);
//   2. delete_own_account() deletes the account and, through the database's
//      cascades, everything that belongs to it. It refuses staff accounts;
//   3. the session cookies are cleared.
// Files go first: if that fails, nothing is deleted and they can try again.

export type DeleteAccountResult = { ok: true } | { ok: false; error: "account.errStaff" | "common.errGeneric" };

const BUCKET = "submissions";

export async function deleteMyAccount(): Promise<DeleteAccountResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "common.errGeneric" };
  if (user.roles.length > 0) return { ok: false, error: "account.errStaff" };

  const supabase = await createSupabaseServerClient();
  try {
    // Files are stored as <course>/<user>/<lesson>/<file>. Collect the ones
    // on submissions, plus any left from an upload that was never submitted.
    const paths = new Set<string>();
    const [{ data: subs, error: subsError }, { data: access, error: accessError }] = await Promise.all([
      supabase.from("assignment_submissions").select("file_path").eq("user_id", user.id),
      supabase.from("course_access").select("course_id").eq("user_id", user.id),
    ]);
    if (subsError) throw subsError;
    if (accessError) throw accessError;
    for (const s of subs ?? []) if (s.file_path) paths.add(s.file_path as string);

    const storage = supabase.storage.from(BUCKET);
    for (const { course_id } of access ?? []) {
      const folder = `${course_id}/${user.id}`;
      const { data: lessons, error } = await storage.list(folder);
      if (error) throw error;
      for (const lesson of lessons ?? []) {
        const { data: files, error: filesError } = await storage.list(`${folder}/${lesson.name}`);
        if (filesError) throw filesError;
        for (const file of files ?? []) paths.add(`${folder}/${lesson.name}/${file.name}`);
      }
    }
    if (paths.size > 0) {
      const { error } = await storage.remove([...paths]);
      if (error) throw error;
    }

    const { error } = await supabase.rpc("delete_own_account");
    if (error) {
      if ((error.message ?? "").includes("staff_account")) return { ok: false, error: "account.errStaff" };
      throw error;
    }
  } catch (caught) {
    console.error("Account deletion failed:", caught);
    return { ok: false, error: "common.errGeneric" };
  }

  // The account is gone; clear this browser's session.
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  return { ok: true };
}
