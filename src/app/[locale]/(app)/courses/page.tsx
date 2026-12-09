import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { PageHero, TeacherCount } from "@/components/catalogue/Catalogue";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { getCourseTypes } from "@/lib/content/catalogue";
import { courseTypeIcon } from "@/lib/content/icons";
import { localized } from "@/lib/content/text";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("landing.typesTitle"), description: t("landing.typesSub") };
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
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(250px,1fr))]">
            {types.map((type) => (
              <Link
                key={type.id}
                href={`/types/${type.slug}`}
                className="block rounded-card border border-line bg-white p-5 no-underline transition-[transform,box-shadow] duration-150 hover:-translate-y-[3px] hover:shadow-card"
              >
                <span className="mb-3 grid h-12 w-12 place-items-center rounded-[14px] bg-navy text-gold">
                  <Icon name={courseTypeIcon(type.icon)} className="h-[26px] w-[26px]" />
                </span>
                <h3 className="mb-1 text-[1.1rem]">{localized(locale, type.title_am, type.title_en)}</h3>
                <p className="text-[0.93rem] text-muted">{localized(locale, type.description_am, type.description_en)}</p>
                <span className="flex flex-wrap gap-1.5">
                  <TeacherCount n={type.courseCount} />
                  {!type.published ? <Badge>{t("common.draft")}</Badge> : null}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
