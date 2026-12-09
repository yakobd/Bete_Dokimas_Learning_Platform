// Small helpers for the bilingual _am / _en columns.

export type AppLocale = "am" | "en";

/** The text in the page language, falling back to the other one if empty. */
export function localized(locale: string, am: string | null | undefined, en: string | null | undefined): string {
  const first = locale === "en" ? en : am;
  const second = locale === "en" ? am : en;
  return (first ?? "").trim() || (second ?? "").trim();
}

/** Public URL of a file in the public-media bucket, or null. */
export function publicMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/public-media/${encoded}`;
}
