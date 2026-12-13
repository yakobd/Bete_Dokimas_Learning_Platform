import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { InstructorPhoto, PageHero, TotalDuration } from "@/components/catalogue/Catalogue";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormAlert } from "@/components/ui/FormAlert";
import { Icon } from "@/components/ui/Icon";
import { RequestButton } from "@/components/access/RequestButton";
import { StatusBadge } from "@/components/access/StatusBadge";
import { IntroVideo } from "@/components/video/IntroVideo";
import { getMyAccess } from "@/lib/access/access";
import { getCurrentUser } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/roles";
import { getCoursePreview } from "@/lib/content/catalogue";
import { localized } from "@/lib/content/text";
import { formatDuration, isValidSlug } from "@/lib/content/validation";
import { formatDate, type AppLocale } from "@/lib/formatDate";
import { pageMetadata } from "@/lib/seo";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const preview = isValidSlug(slug) ? await getCoursePreview(slug) : null;
  if (!preview) return {};
  return pageMetadata({
    locale,
    path: `/courses/${slug}`,
    title: localized(locale, preview.course.title_am, preview.course.title_en),
    description: localized(locale, preview.course.summary_am, preview.course.summary_en),
  });
}

/**
 * Course preview: about, outcomes, instructor and the outline with lesson
 * titles only. Lesson videos and notes are not read here at all; they live
 * in lesson_content, which visitors cannot query. The only video is the
 * course's public intro video (decision 23).
 */
export default async function CoursePreviewPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  if (!isValidSlug(slug)) notFound();
  const [t, preview, user] = await Promise.all([getTranslations(), getCoursePreview(slug), getCurrentUser()]);
  if (!preview) notFound();
  const { course, type, instructor, phases, lessonCount, totalSeconds, intro } = preview;
  const courseTitle = localized(locale, course.title_am, course.title_en);
  // The page language's video, or the other one if that is empty.
  const introVideo = localized(locale, intro?.video_am, intro?.video_en);

  // The page language's list, or the other language's if that one is empty.
  const [ownOutcomes, otherOutcomes] =
    locale === "en" ? [course.outcomes_en, course.outcomes_am] : [course.outcomes_am, course.outcomes_en];
  const outcomes = ownOutcomes.length > 0 ? ownOutcomes : otherOutcomes;
  const isStaff = Boolean(user && user.roles.length > 0);
  // The student's own request for this course, if any.
  const access = user && !isStaff ? ((await getMyAccess(user.id)).get(course.id) ?? null) : null;
  const about = localized(locale, course.about_am, course.about_en) || localized(locale, course.summary_am, course.summary_en);

  return (
    <>
      <PageHero
        back={type ? { href: `/types/${type.slug}`, label: localized(locale, type.title_am, type.title_en) } : undefined}
        title={courseTitle}
        lead={localized(locale, course.summary_am, course.summary_en)}
      >
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[0.9rem]">
          <span className="flex items-center gap-1.5">
            <Icon name="layers" className="text-gold" /> {phases.length} {t("course.phasesN")}
          </span>
          <span className="flex items-center gap-1.5">
            <Icon name="play" className="text-gold" /> {lessonCount} {t("course.lessonsN")}
          </span>
          <span className="flex items-center gap-1.5">
            <Icon name="clock" className="text-gold" /> <TotalDuration seconds={totalSeconds} />
          </span>
          <span className="flex items-center gap-1.5">
            <Icon name="globe" className="text-gold" /> {t("course.langBoth")}
          </span>
        </div>
        {introVideo ? (
          <IntroVideo videoId={introVideo} title={courseTitle} className="mt-5 max-w-[720px]" />
        ) : user && isAdminRole(user.roles) ? (
          // Only admins see where the video goes; visitors see no empty space.
          <ButtonLink href={`/admin/content/courses/${course.id}#intro-video`} variant="onDark" size="sm" className="mt-5">
            <Icon name="play" /> {t("studio.addIntro")}
          </ButtonLink>
        ) : null}
      </PageHero>

      <section className="py-[38px]">
        <div className="mx-auto grid max-w-[1120px] gap-7 px-[18px] md:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            {!course.published ? <FormAlert tone="info">{t("course.draftBanner")}</FormAlert> : null}
            <h2>{t("course.about")}</h2>
            {about.split(/\n\s*\n/).map((paragraph, i) => (
              <p key={i} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}

            {outcomes.length > 0 ? (
              <>
                <h3 className="mt-6">{t("course.youLearn")}</h3>
                <ul className="m-0 list-none space-y-1.5 p-0">
                  {outcomes.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Icon name="check" className="mt-[3px] text-gold-deep" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}

            <h2 className="mt-8">{t("course.outline")}</h2>
            {phases.map((phase, index) => (
              <div key={phase.id} className="mb-3.5 rounded-[14px] border border-line bg-white">
                <div className="flex flex-wrap items-baseline gap-x-2.5 border-b border-line px-4 py-3">
                  <span className="text-[0.8rem] font-semibold tracking-[0.04em] text-gold-text uppercase">
                    {t("course.phase")} {index + 1}
                  </span>
                  <b className="break-words text-navy">{localized(locale, phase.title_am, phase.title_en)}</b>
                </div>
                <ul className="m-0 list-none p-0">
                  {phase.lessons.map((lesson) => (
                    <li key={lesson.id} className="flex items-start gap-2.5 border-b border-[#f2ede4] px-4 py-2.5 last:border-b-0">
                      <Icon name="lock" className="mt-[3px] text-muted" />
                      <span className="min-w-0 grow break-words">
                        {localized(locale, lesson.title_am, lesson.title_en)}
                        {!lesson.published ? (
                          <Badge className="ml-2 align-middle">{t("common.draft")}</Badge>
                        ) : null}
                      </span>
                      <span className="flex-none text-[0.85rem] text-muted">{formatDuration(lesson.duration_seconds)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="flex items-start gap-2 text-[0.88rem] text-muted">
              <Icon name="shield" className="mt-[3px] text-gold-deep" /> {t("course.lockedNote")}
            </p>
          </div>

          <aside className="min-w-0">
            <Card className="mb-4 md:sticky md:top-[90px]">
              {!user ? (
                <>
                  <h3>{t("course.ctaGuestT")}</h3>
                  <p className="text-[0.93rem]">{t("course.ctaGuestD")}</p>
                  <ButtonLink href={{ pathname: "/register", query: { course: course.slug } }} variant="gold" block>
                    {t("course.regRequest")}
                  </ButtonLink>
                  <p className="mt-2.5 mb-0 text-center text-[0.88rem]">
                    {t("course.haveAccount")}{" "}
                    <Link href={{ pathname: "/login", query: { next: `/courses/${course.slug}` } }}>{t("common.login")}</Link>
                  </p>
                </>
              ) : isStaff ? (
                <>
                  <p className="text-[0.93rem]">{t("course.ctaStaff")}</p>
                  <ButtonLink href={`/learn/${course.slug}`} variant="gold" block className="mb-2">
                    {t("course.openLessons")}
                  </ButtonLink>
                  {isAdminRole(user.roles) ? (
                    <ButtonLink href={`/admin/content/courses/${course.id}`} variant="ghost" block>
                      <Icon name="edit" /> {t("studio.edit")}
                    </ButtonLink>
                  ) : null}
                </>
              ) : !access ? (
                <>
                  <h3>{t("course.ctaGuestT")}</h3>
                  <p className="text-[0.93rem]">{t("course.ctaNoneD")}</p>
                  {course.published ? (
                    <>
                      <RequestButton courseId={course.id} hasPartner={Boolean(user.coupleId)} block />
                      {user.coupleId ? (
                        <p className="mt-2.5 mb-0 text-center text-[0.85rem] text-muted">{t("course.requestBothNote")}</p>
                      ) : null}
                    </>
                  ) : null}
                </>
              ) : access.status === "pending" ? (
                <>
                  <StatusBadge status="pending" />
                  <p className="mt-2.5 text-[0.93rem]">{t("course.ctaPendingD")}</p>
                  <p className="m-0 text-[0.85rem] text-muted">
                    {t("course.requested")}: {formatDate(access.requestedAt, locale as AppLocale)}
                  </p>
                </>
              ) : access.status === "approved" ? (
                <>
                  <StatusBadge status="approved" />
                  <p className="mt-2.5 text-[0.93rem]">{t("course.ctaApprovedD")}</p>
                  <ButtonLink href={`/learn/${course.slug}`} variant="gold" block>
                    {t("course.openLessons")}
                  </ButtonLink>
                </>
              ) : (
                <>
                  <StatusBadge status={access.status} />
                  <p className="mt-2.5 mb-0 text-[0.93rem]">{t("course.ctaRejectedD")}</p>
                </>
              )}
            </Card>

            {instructor ? (
              <Card>
                <h3>{t("course.instructor")}</h3>
                <div className="flex items-center gap-3">
                  <InstructorPhoto instructor={instructor} locale={locale} />
                  <div className="min-w-0">
                    <div className="break-words font-bold leading-tight text-navy">
                      {localized(locale, instructor.name_am, instructor.name_en)}
                    </div>
                    <div className="text-[0.85rem] text-muted">{localized(locale, instructor.role_am, instructor.role_en)}</div>
                  </div>
                </div>
                {localized(locale, instructor.bio_am, instructor.bio_en) ? (
                  <p className="mt-3 mb-0 whitespace-pre-line text-[0.9rem] text-muted">
                    {localized(locale, instructor.bio_am, instructor.bio_en)}
                  </p>
                ) : null}
              </Card>
            ) : null}
          </aside>
        </div>
      </section>
    </>
  );
}
