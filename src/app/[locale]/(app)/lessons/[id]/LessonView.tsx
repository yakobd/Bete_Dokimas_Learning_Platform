"use client";

import { useTranslations } from "next-intl";
import { useCallback, useState, type ReactNode } from "react";
import { useRouter } from "@/i18n/navigation";
import { ButtonLink, Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import type { ExerciseResult, LessonPage } from "@/lib/learning/lesson";
import { videoDone, watchedPercent } from "@/lib/learning/outline";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { AssignmentPane } from "./AssignmentPane";
import { ExercisesPane } from "./ExercisesPane";
import { LessonPlayer, type ProgressReport } from "./LessonPlayer";
import { MyNotesPane } from "./MyNotesPane";
import { QuestionsPane } from "./QuestionsPane";

type CompleteError =
  | "lesson.rqVideo"
  | "lesson.rqEx"
  | "lesson.rqAssign"
  | "common.errGeneric"
  | "common.errOffline";

/**
 * The interactive part of the lesson page: player, requirements and the
 * Complete button, and the tabs. Everything shown here is checked again by
 * the database (complete_lesson() refuses unmet requirements).
 */
export function LessonView({
  page,
  userId,
  initialProgress,
  nextAfterThis,
  notes,
  isStudent,
}: {
  page: LessonPage;
  userId: string;
  initialProgress: { watched: number; duration: number; position: number; completed: boolean };
  /** The next lesson in the course, for the "Next lesson" link once done. */
  nextAfterThis: string | null;
  /** The Notes tab, rendered on the server. */
  notes: ReactNode;
  isStudent: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const toast = useToast();
  const { lesson, content, exercises, assignment } = page;

  const [progress, setProgress] = useState(initialProgress);
  const [result, setResult] = useState<ExerciseResult | null>(page.result);
  const [assignDone, setAssignDone] = useState(page.submission !== null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CompleteError | null>(null);
  const [courseDone, setCourseDone] = useState(false);
  const [next, setNext] = useState<string | null>(nextAfterThis);

  const onReport = useCallback((report: ProgressReport) => {
    setProgress((p) => ({ ...report, completed: p.completed || report.completed }));
  }, []);

  const hasVideo = Boolean(content?.video_id);
  const duration = progress.duration || lesson.duration_seconds;
  const req = {
    video: !hasVideo || videoDone(progress.watched, duration),
    ex: exercises.length === 0 || result !== null,
    assign: !assignment || assignDone || page.submission !== null,
  };
  const allMet = req.video && req.ex && req.assign;

  async function complete() {
    setBusy(true);
    setError(null);
    const { data, error: rpcError } = await createSupabaseBrowserClient().rpc("complete_lesson", { p_lesson: lesson.id });
    setBusy(false);
    if (rpcError) {
      const message = rpcError.message ?? "";
      setError(
        message.includes("video_not_watched")
          ? "lesson.rqVideo"
          : message.includes("exercises_not_done")
            ? "lesson.rqEx"
            : message.includes("assignment_not_submitted")
              ? "lesson.rqAssign"
              : /failed to fetch|network/i.test(message)
                ? "common.errOffline"
                : "common.errGeneric",
      );
      return;
    }
    const d = (data ?? {}) as { next_lesson?: string | null; course_complete?: boolean };
    setProgress((p) => ({ ...p, completed: true }));
    setNext(d.next_lesson ?? null);
    if (d.course_complete) {
      setCourseDone(true);
      toast(t("toast.toastCourseDone"));
    } else {
      toast(t("toast.toastLessonDone"));
    }
    router.refresh();
  }

  const items: { ok: boolean; label: string }[] = [
    {
      ok: req.video,
      label: hasVideo
        ? `${t("lesson.rqVideo")} (${watchedPercent(progress.watched, duration)}%)`
        : t("lesson.noVideo"),
    },
    { ok: req.ex, label: exercises.length ? t("lesson.rqEx") : t("lesson.rqExNone") },
    { ok: req.assign, label: assignment ? t("lesson.rqAssign") : t("lesson.rqAssignNone") },
  ];

  return (
    <div className="min-w-0">
      {hasVideo && content?.video_id ? (
        <LessonPlayer
          key={content.video_id}
          lessonId={lesson.id}
          videoId={content.video_id}
          startAt={progress.position < duration - 5 ? progress.position : 0}
          onReport={onReport}
        />
      ) : null}

      {courseDone ? (
        <div className="mt-4 rounded-[14px] border border-gold bg-[linear-gradient(135deg,var(--color-cream),var(--color-blush))] p-5 text-center">
          <Icon name="spark" className="mx-auto mb-1 block h-8 w-8 text-gold-deep" />
          <h2 className="mb-1">{t("lesson.courseDoneTitle")}</h2>
          <p className="mb-3">{t("lesson.courseDoneD")}</p>
          <ButtonLink href="/me" variant="gold">
            {t("nav.myCourses")}
          </ButtonLink>
        </div>
      ) : null}

      <div
        className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border p-3.5 ${
          progress.completed ? "border-ok bg-ok-tint" : "border-line bg-white"
        }`}
      >
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {items.map((item) => (
            <li
              key={item.label}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8rem] ${
                item.ok ? "bg-ok-tint text-ok" : "bg-[#f2efe9] text-muted"
              }`}
            >
              <Icon name={item.ok ? "check" : "circle"} />
              {item.label}
            </li>
          ))}
        </ul>
        {progress.completed ? (
          <div className="flex flex-wrap items-center gap-2.5 font-semibold text-ok">
            <span className="flex items-center gap-1.5">
              <Icon name="check" /> {t("lesson.lessonDone")}
            </span>
            {next ? (
              <ButtonLink href={`/lessons/${next}`} variant="gold" size="sm">
                {t("lesson.nextLesson")} →
              </ButtonLink>
            ) : null}
          </div>
        ) : (
          <Button variant={allMet ? "gold" : "primary"} size="sm" disabled={!allMet || busy} onClick={complete}>
            {busy ? t("common.pleaseWait") : t("lesson.completeLesson")}
          </Button>
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-2 mb-0 text-[0.88rem] font-medium text-bad">
          {t(error)}
        </p>
      ) : null}

      <div className="mt-4">
        <Tabs
          items={[
            { id: "notes", label: t("lesson.tab_notes"), content: notes },
            {
              id: "ex",
              label: t("lesson.tab_ex"),
              count: exercises.length,
              content: (
                <ExercisesPane
                  key={result ? `r-${result.at}` : "new"}
                  lessonId={lesson.id}
                  exercises={exercises}
                  initialResult={result}
                  canAnswer
                  onDone={setResult}
                />
              ),
            },
            {
              id: "assign",
              label: t("lesson.tab_assign"),
              count: assignment ? 1 : 0,
              content: (
                <AssignmentPane
                  lessonId={lesson.id}
                  courseId={lesson.course_id}
                  userId={userId}
                  prompt={assignment}
                  submission={page.submission}
                  canSubmit={isStudent}
                  onDone={() => setAssignDone(true)}
                />
              ),
            },
            {
              id: "q",
              label: t("lesson.tab_q"),
              count: page.questions.length,
              content: <QuestionsPane lessonId={lesson.id} questions={page.questions} canAsk={isStudent} />,
            },
            {
              id: "my",
              label: t("lesson.tab_my"),
              content: <MyNotesPane lessonId={lesson.id} userId={userId} initial={page.note} />,
            },
          ]}
        />
      </div>
    </div>
  );
}
