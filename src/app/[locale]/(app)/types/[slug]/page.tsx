import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { InstructorPhoto, PageHero, TotalDuration } from "@/components/catalogue/Catalogue";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormAlert } from "@/components/ui/FormAlert";
import { getCourseTypeBySlug } from "@/lib/content/catalogue";
import { localized, publicMediaUrl } from "@/lib/content/text";
import { isValidSlug } from "@/lib/content/validation";
import { pageMetadata } from "@/lib/seo";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const found = isValidSlug(slug) ? await getCourseTypeBySlug(slug) : null;
  if (!found) return {};
  return pageMetadata({
    locale,
    path: `/types/${slug}`,
    title: localized(locale, found.type.title_am, found.type.title_en),
    description: localized(locale, found.type.description_am, found.type.description_en),
  });
}

/** One course type: a card per instructor's course, as in the prototype. */
export default async function CourseTypePage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  if (!isValidSlug(slug)) notFound();
  const [t, found] = await Promise.all([getTranslations(), getCourseTypeBySlug(slug)]);
  if (!found) notFound();
  const { type, courses } = found;

  return (
    <>
      <PageHero
        back={{ href: "/courses", label: t("landing.typesTitle") }}
        title={localized(locale, type.title_am, type.title_en)}
        lead={localized(locale, type.description_am, type.description_en)}
      />
      <section className="py-[38px]">
        <div className="mx-auto max-w-[1120px] px-[18px]">
          {!type.published ? <FormAlert tone="info">{t("course.draftBanner")}</FormAlert> : null}
          {courses.length === 0 ? <EmptyState>{t("course.noCourses")}</EmptyState> : null}
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
            {courses.map((course) => {
              const cover = publicMediaUrl(course.cover_path);
              return (
                <article key={course.id} className="flex flex-col overflow-hidden rounded-card border border-line bg-white">
                  {cover ? (
                    <div className="relative aspect-[16/9] w-full bg-cream">
                      <Image src={cover} alt="" fill sizes="(min-width: 768px) 360px, 100vw" className="object-cover" />
                    </div>
                  ) : null}
                  <div className="flex grow flex-col p-5">
                    {course.instructor ? (
                      <div className="mb-3 flex items-center gap-3">
                        <InstructorPhoto instructor={course.instructor} locale={locale} />
                        <div className="min-w-0">
                          <h3 className="m-0 break-words text-[1.05rem]">
                            {localized(locale, course.instructor.name_am, course.instructor.name_en)}
                          </h3>
                          <span className="text-[0.85rem] text-muted">
                            {localized(locale, course.instructor.role_am, course.instructor.role_en)}
                          </span>
                        </div>
                      </div>
                    ) : null}
                    <h4 className="m-0 break-words text-[1rem] text-navy">{localized(locale, course.title_am, course.title_en)}</h4>
                    <p className="mt-1 mb-2 text-[0.9rem] text-muted">{localized(locale, course.summary_am, course.summary_en)}</p>
                    <p className="mt-auto mb-3 text-[0.82rem] text-muted">
                      {course.phaseCount} {t("course.phasesN")} · {course.lessonCount} {t("course.lessonsN")} ·{" "}
                      <TotalDuration seconds={course.totalSeconds} />
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <ButtonLink href={`/courses/${course.slug}`} size="sm">
                        {t("common.preview")}
                      </ButtonLink>
                      {!course.published ? <Badge>{t("common.draft")}</Badge> : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
