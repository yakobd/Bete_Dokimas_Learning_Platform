import { getTranslations } from "next-intl/server";
import { isValidSlug } from "@/lib/content/validation";
import { SHARE_ALT, SHARE_SIZE, SHARE_TYPE, shareImage } from "@/lib/shareImage";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createSupabasePublicClient } from "@/lib/supabase/public";

// Share picture for a course type: its title in both languages.
export const alt = SHARE_ALT;
export const size = SHARE_SIZE;
export const contentType = SHARE_TYPE;

export default async function Image({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const en = locale === "en";
  const t = await getTranslations({ locale: en ? "en" : "am" });
  const kicker = `${t("common.brand")} · ${t("landing.typesTitle")}`;

  let type: { title_am: string; title_en: string } | null = null;
  if (hasSupabaseEnv() && isValidSlug(slug)) {
    const { data } = await createSupabasePublicClient()
      .from("course_types")
      .select("title_am, title_en")
      .eq("slug", slug)
      .eq("published", true)
      .maybeSingle();
    type = data;
  }
  if (!type) return shareImage({ kicker, title: t("landing.heroTitle") });

  const title = en ? type.title_en || type.title_am : type.title_am || type.title_en;
  const other = en ? type.title_am : type.title_en;
  return shareImage({ kicker, title, subtitle: other && other !== title ? other : undefined });
}
