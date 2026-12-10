import { getTranslations } from "next-intl/server";
import { isValidSlug } from "@/lib/content/validation";
import { SHARE_ALT, SHARE_SIZE, SHARE_TYPE, shareImage } from "@/lib/shareImage";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createSupabasePublicClient } from "@/lib/supabase/public";

// Share picture for a course: its title in both languages and its teacher.
// Read as a visitor, so an unpublished course gets the general picture.
export const alt = SHARE_ALT;
export const size = SHARE_SIZE;
export const contentType = SHARE_TYPE;

type Row = {
  title_am: string;
  title_en: string;
  instructors: { name_am: string; name_en: string } | null;
  course_types: { title_am: string; title_en: string } | null;
};

export default async function Image({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const en = locale === "en";
  const t = await getTranslations({ locale: en ? "en" : "am" });

  let course: Row | null = null;
  if (hasSupabaseEnv() && isValidSlug(slug)) {
    const { data } = await createSupabasePublicClient()
      .from("courses")
      .select("title_am, title_en, instructors(name_am, name_en), course_types(title_am, title_en)")
      .eq("slug", slug)
      .eq("published", true)
      .maybeSingle();
    course = data as unknown as Row | null;
  }
  if (!course) {
    return shareImage({ kicker: `${t("common.brand")} · ${t("common.brandSub")}`, title: t("landing.heroTitle") });
  }

  const pick = (am: string, enText: string) => (en ? enText || am : am || enText);
  const other = (am: string, enText: string) => (en ? am : enText);
  const type = course.course_types ? pick(course.course_types.title_am, course.course_types.title_en) : t("common.brand");
  const teacher = course.instructors ? pick(course.instructors.name_am, course.instructors.name_en) : "";
  const otherTitle = other(course.title_am, course.title_en);

  return shareImage({
    kicker: teacher ? `${type} · ${teacher}` : type,
    title: pick(course.title_am, course.title_en),
    subtitle: otherTitle && otherTitle !== pick(course.title_am, course.title_en) ? otherTitle : undefined,
  });
}
