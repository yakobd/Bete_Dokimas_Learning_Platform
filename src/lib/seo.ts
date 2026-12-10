import type { Metadata } from "next";
import { routing } from "@/i18n/routing";

// Search and sharing metadata for the public pages.
//
// Search engines stay out until launch: the site is indexable only when
// ALLOW_INDEXING=true is set on the server (Phase 7). Until then every page
// says noindex and robots.txt disallows everything.

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3030").replace(/\/+$/, "");
}

export function isIndexable(): boolean {
  return process.env.ALLOW_INDEXING === "true";
}

const OG_LOCALE = { am: "am_ET", en: "en_US" } as const;

/** Links to the same page in every language, for hreflang. `path` has no locale prefix. */
export function languageAlternates(path: string): Record<string, string> {
  const suffix = path === "/" ? "" : path;
  const links: Record<string, string> = {};
  for (const locale of routing.locales) links[locale] = `/${locale}${suffix}`;
  links["x-default"] = `/${routing.defaultLocale}${suffix}`;
  return links;
}

/**
 * Title, description, canonical link, hreflang alternates and Open Graph
 * data for one public page. The share image comes from the nearest
 * opengraph-image file.
 */
export function pageMetadata({
  locale,
  path,
  title,
  description,
}: {
  locale: string;
  /** The page's path without the locale, starting with "/". */
  path: string;
  title: Metadata["title"];
  description: string;
}): Metadata {
  const suffix = path === "/" ? "" : path;
  const ogTitle = typeof title === "string" ? title : title && "absolute" in title ? title.absolute : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/${locale}${suffix}`, languages: languageAlternates(path) },
    openGraph: {
      type: "website",
      siteName: "Bete Dokimas · ቤተ ዶኪማስ",
      locale: OG_LOCALE[locale === "en" ? "en" : "am"],
      alternateLocale: OG_LOCALE[locale === "en" ? "am" : "en"],
      url: `/${locale}${suffix}`,
      title: ogTitle,
      description,
    },
    twitter: { card: "summary_large_image", title: ogTitle, description },
  };
}
