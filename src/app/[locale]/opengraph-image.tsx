import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { SHARE_ALT, SHARE_SIZE, SHARE_TYPE, shareImage } from "@/lib/shareImage";

// The share picture for the landing page and every page without its own.
export const alt = SHARE_ALT;
export const size = SHARE_SIZE;
export const contentType = SHARE_TYPE;

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: requested } = await params;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const t = await getTranslations({ locale });
  return shareImage({
    kicker: `${t("common.brand")} · ${t("common.brandSub")}`,
    title: t("landing.heroTitle"),
    subtitle: t("landing.heroMeta"),
  });
}
