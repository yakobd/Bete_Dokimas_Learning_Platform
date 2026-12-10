import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/ui/Icon";
import { localized } from "@/lib/content/text";
import type { LearnCourse } from "@/lib/learning/data";
import type { LessonState } from "@/lib/learning/outline";
import { formatDuration } from "@/lib/content/validation";

/**
 * The course's phases and lessons with done, open and locked marks. Locked
 * lessons are not links (the database would refuse their content anyway).
 */
export async function OutlineList({
  course,
  states,
  current,
  locale,
  compact = false,
}: {
  course: LearnCourse;
  states: Record<string, LessonState>;
  current: string | null;
  locale: string;
  compact?: boolean;
}) {
  const t = await getTranslations();

  return (
    <div>
      {course.phases
        .filter((phase) => phase.lessons.length > 0)
        .map((phase, index) => (
          <div key={phase.id} className={`rounded-[14px] border border-line bg-white ${compact ? "mb-2.5" : "mb-3.5"}`}>
            <div className="flex flex-wrap items-baseline gap-x-2.5 border-b border-line px-4 py-2.5">
              <span className="text-[0.78rem] font-semibold tracking-[0.04em] text-gold-text uppercase">
                {t("course.phase")} {index + 1}
              </span>
              <b className="break-words text-navy">{localized(locale, phase.title_am, phase.title_en)}</b>
            </div>
            <ul className="m-0 list-none p-0">
              {phase.lessons.map((lesson) => {
                const state = states[lesson.id] ?? "locked";
                const isCurrent = lesson.id === current;
                const inner = (
                  <>
                    <Icon
                      name={state === "done" ? "check" : state === "locked" ? "lock" : "play"}
                      className={`mt-[3px] flex-none ${state === "done" ? "text-ok" : state === "locked" ? "text-muted" : "text-gold-deep"}`}
                    />
                    <span className="min-w-0 grow break-words">{localized(locale, lesson.title_am, lesson.title_en)}</span>
                    <span className="flex-none text-[0.82rem] text-muted">{formatDuration(lesson.duration_seconds)}</span>
                  </>
                );
                const rowClass = `flex items-start gap-2.5 px-4 py-2.5 ${isCurrent ? "bg-gold-tint" : ""}`;
                return (
                  <li key={lesson.id} className="border-b border-[#f2ede4] last:border-b-0" aria-current={isCurrent ? "step" : undefined}>
                    {state === "locked" ? (
                      <div className={`${rowClass} text-muted`}>{inner}</div>
                    ) : (
                      <Link href={`/lessons/${lesson.id}`} className={`${rowClass} text-charcoal no-underline hover:bg-[#fcfaf6]`}>
                        {inner}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
    </div>
  );
}
