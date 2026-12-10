import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { PageHero } from "@/components/catalogue/Catalogue";
import { TypeCards } from "@/components/catalogue/TypeCards";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCourseTypes } from "@/lib/content/catalogue";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return pageMetadata({ locale, path: "/courses", title: t("landing.typesTitle"), description: t("landing.typesSub") });
}

/** All course types, as cards. Visitors see the published ones. */
export default async function CoursesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, types] = await Promise.all([getTranslations(), getCourseTypes()]);

  return (
    <>
      <PageHero title={t("landing.typesTitle")} lead={t("landing.typesSub")} />
      <section className="py-[38px]">
        <div className="mx-auto max-w-[1120px] px-[18px]">
          {types.length === 0 ? <EmptyState>{t("course.noTypes")}</EmptyState> : null}
          <TypeCards types={types} locale={locale} heading="h2" />
        </div>
      </section>
    </>
  );
}
