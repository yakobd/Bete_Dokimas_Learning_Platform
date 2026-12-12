import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * The home page's public intro video IDs (decision 23). Everyone may read
 * them; only the super admin changes them. Any error gives "no video", so the
 * home page never fails because of it.
 */
export const getSiteVideo = cache(async (): Promise<{ am: string | null; en: string | null }> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("site_settings").select("intro_video_am, intro_video_en").maybeSingle();
  const row = data as { intro_video_am: string | null; intro_video_en: string | null } | null;
  return { am: row?.intro_video_am ?? null, en: row?.intro_video_en ?? null };
});
