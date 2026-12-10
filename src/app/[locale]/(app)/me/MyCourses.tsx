import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { RequestButton } from "@/components/access/RequestButton";
import { StatusBadge } from "@/components/access/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { ProgressRing } from "@/components/learning/Progress";
import { getMyAccess, getPublishedCourses, type PublishedCourse } from "@/lib/access/access";
import type { DashboardCourse } from "@/lib/learning/data";
import type { MyAccess } from "@/lib/access/status";
import { localized } from "@/lib/content/text";
import { formatDate, type AppLocale } from "@/lib/formatDate";

/**
 * The student's courses: approved, waiting, not approved or removed, and the
 * other published courses they can still request. Only published courses are
 * readable by students, so a request for a course that was unpublished later
 * is not listed.
 */
export async function MyCourses({
  userId,
  hasPartner,
  canRequest,
  learning,
  locale,
}: {
  userId: string;
  hasPartner: boolean;
  canRequest: boolean;
  /** Approved courses with progress (from the page). */
  learning: DashboardCourse[];
  locale: string;
}) {
  const [t, access, courses] = await Promise.all([getTranslations(), getMyAccess(userId), getPublishedCourses()]);

  const withStatus = (status: MyAccess["status"][]) =>
    courses.flatMap((course) => {
      const row = access.get(course.id);
      return row && status.includes(row.status) ? [{ course, row }] : [];
    });
  const pending = withStatus(["pending"]);
  const closed = withStatus(["rejected", "revoked"]);
  const rest = courses.filter((course) => !access.has(course.id));

  const subtitle = (course: PublishedCourse) =>
    course.instructor ? localized(locale, course.instructor.name_am, course.instructor.name_en) : "";

  return (
    <>
      <h2>{t("nav.myCourses")}</h2>
      {learning.length > 0 ? (
        learning.map((item) => (
          <Card key={item.course.id} className="mb-3.5">
            <div className="flex items-center gap-4">
              <ProgressRing percent={item.percent} size={72} />
              <div className="min-w-0">
                <h3 className="m-0 break-words">{localized(locale, item.course.title_am, item.course.title_en)}</h3>
                <div className="text-[0.85rem] text-muted">
                  {item.course.instructor
                    ? `${localized(locale, item.course.instructor.name_am, item.course.instructor.name_en)} · `
                    : ""}
                  {t("course.doneOf", { done: item.done, total: item.total })}
                </div>
                {item.next ? (
                  <div className="mt-1.5 break-words text-[0.88rem]">
                    <b>{t("dashboard.nextUp")}:</b> {localized(locale, item.next.title_am, item.next.title_en)}
                  </div>
                ) : item.total > 0 ? (
                  <Badge tone="ok" className="mt-1.5">
                    {t("dashboard.allDone")}
                  </Badge>
                ) : null}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {item.next ? (
                <ButtonLink href={`/lessons/${item.next.id}`} variant="gold" size="sm">
                  {t(item.started ? "course.continue" : "course.start")}
                </ButtonLink>
              ) : null}
              <ButtonLink href={`/learn/${item.course.slug}`} variant="ghost" size="sm">
                {t("course.outline")}
              </ButtonLink>
            </div>
          </Card>
        ))
      ) : (
        <EmptyState>
          <Icon name="hour" className="mx-auto block h-6 w-6" />
          <p className="mb-0 mt-1.5">{t("dashboard.noApproved")}</p>
        </EmptyState>
      )}

      {pending.length > 0 ? (
        <>
          <h2 className="mt-[26px]">{t("dashboard.pendingTitle")}</h2>
          {pending.map(({ course, row }) => (
            <Card key={course.id} className="mb-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="m-0 min-w-0 break-words">{localized(locale, course.title_am, course.title_en)}</h3>
                <StatusBadge status="pending" />
              </div>
              <div className="text-[0.88rem] text-muted">
                {subtitle(course) ? `${subtitle(course)} · ` : ""}
                {t("course.requested")}: {formatDate(row.requestedAt, locale as AppLocale)}
              </div>
              <ol className="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0">
                <Step tone="done">{t("dashboard.tl1")}</Step>
                <Step tone="done">{t("dashboard.tl2")}</Step>
                <Step tone="now">{t("dashboard.tl3")}</Step>
                <Step tone="todo">{t("dashboard.tl4")}</Step>
              </ol>
            </Card>
          ))}
        </>
      ) : null}

      {closed.map(({ course, row }) => (
        <Card key={course.id} className="mb-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="m-0 min-w-0 break-words">{localized(locale, course.title_am, course.title_en)}</h3>
            <StatusBadge status={row.status} />
          </div>
          <p className="mb-0 mt-1.5 text-[0.88rem] text-muted">{t("course.ctaRejectedD")}</p>
        </Card>
      ))}

      {rest.length > 0 ? (
        <>
          <h2 className="mt-[26px]">{t("dashboard.moreCourses")}</h2>
          <div className="grid gap-3.5 sm:grid-cols-2">
            {rest.map((course) => (
              <Card key={course.id} className="flex flex-col">
                {course.type ? (
                  <Badge tone="gold" className="self-start">
                    {localized(locale, course.type.title_am, course.type.title_en)}
                  </Badge>
                ) : null}
                <h3 className="mt-2 break-words">{localized(locale, course.title_am, course.title_en)}</h3>
                <p className="text-[0.88rem] text-muted">{subtitle(course)}</p>
                <div className="mt-auto flex flex-wrap items-start gap-2">
                  <ButtonLink href={`/courses/${course.slug}`} variant="ghost" size="sm">
                    {t("common.preview")}
                  </ButtonLink>
                  {canRequest ? (
                    <div>
                      <RequestButton courseId={course.id} hasPartner={hasPartner} size="sm" />
                    </div>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}

function Step({ tone, children }: { tone: "done" | "now" | "todo"; children: ReactNode }) {
  const tones = {
    done: "bg-ok-tint text-ok",
    now: "bg-warn-tint text-warn",
    todo: "bg-[#f2efe9] text-muted",
  };
  return (
    <li className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.78rem] ${tones[tone]}`}>
      {tone === "done" ? <Icon name="check" /> : tone === "now" ? <Icon name="hour" /> : null}
      {children}
    </li>
  );
}
