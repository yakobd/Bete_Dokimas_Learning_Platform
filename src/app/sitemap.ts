import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { languageAlternates, siteUrl } from "@/lib/seo";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createSupabasePublicClient } from "@/lib/supabase/public";

// Every public page in both languages, with hreflang links between them:
// the landing page, the catalogue, each published course type and course,
// and the legal pages. Read as a visitor, so drafts never appear.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const paths: { path: string; modified?: string }[] = [
    { path: "/" },
    { path: "/courses" },
    { path: "/privacy" },
    { path: "/terms" },
  ];

  if (hasSupabaseEnv()) {
    const supabase = createSupabasePublicClient();
    const [types, courses] = await Promise.all([
      supabase.from("course_types").select("slug, updated_at").eq("published", true),
      supabase.from("courses").select("slug, updated_at").eq("published", true),
    ]);
    for (const t of types.data ?? []) paths.push({ path: `/types/${t.slug}`, modified: t.updated_at });
    for (const c of courses.data ?? []) paths.push({ path: `/courses/${c.slug}`, modified: c.updated_at });
  }

  const absolute = (links: Record<string, string>) =>
    Object.fromEntries(Object.entries(links).map(([lang, href]) => [lang, `${base}${href}`]));

  return paths.flatMap(({ path, modified }) =>
    routing.locales.map((locale) => ({
      url: `${base}/${locale}${path === "/" ? "" : path}`,
      lastModified: modified ? new Date(modified) : undefined,
      alternates: { languages: absolute(languageAlternates(path)) },
    })),
  );
}
