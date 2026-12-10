"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { localized } from "@/lib/content/text";
import type { ExerciseResult, LessonExercise } from "@/lib/learning/lesson";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/**
 * Multiple-choice questions. Answers go to submit_exercise(), which grades
 * them on the server and only then returns the correct options (decision 20).
 */
export function ExercisesPane({
  lessonId,
  exercises,
  initialResult,
  canAnswer,
  onDone,
}: {
  lessonId: string;
  exercises: LessonExercise[];
  initialResult: ExerciseResult | null;
  canAnswer: boolean;
  onDone: (result: ExerciseResult) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [result, setResult] = useState<ExerciseResult | null>(initialResult);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"lesson.answerAll" | "common.errGeneric" | "common.errOffline" | null>(null);

  if (exercises.length === 0) return <p className="m-0 text-muted">{t("lesson.noEx")}</p>;

  async function check() {
    if (exercises.some((e) => answers[e.id] === undefined)) {
      setError("lesson.answerAll");
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error: rpcError } = await createSupabaseBrowserClient().rpc("submit_exercise", {
      p_lesson: lessonId,
      p_answers: answers,
    });
    setBusy(false);
    if (rpcError || !data) {
      console.error(rpcError);
      setError(/failed to fetch|network/i.test(rpcError?.message ?? "") ? "common.errOffline" : "common.errGeneric");
      return;
    }
    setResult(data as ExerciseResult);
    onDone(data as ExerciseResult);
  }

  function retry() {
    setResult(null);
    setAnswers({});
    setError(null);
  }

  return (
    <div>
      {exercises.map((exercise, qi) => {
        const chosen = result ? result.answers[exercise.id] : answers[exercise.id];
        const correct = result?.correct[exercise.id];
        return (
          <fieldset key={exercise.id} className="mb-4 min-w-0 border-0 p-0">
            <legend className="mb-2 break-words font-semibold text-navy">
              {qi + 1}. {localized(locale, exercise.question_am, exercise.question_en)}
            </legend>
            {exercise.options.map((option, oi) => {
              const isCorrect = result && oi === correct;
              const isWrong = result && oi === chosen && oi !== correct;
              return (
                <label
                  key={oi}
                  className={`mb-1.5 flex cursor-pointer items-start gap-2.5 rounded-xl border-[1.5px] px-3 py-2.5 ${
                    isCorrect
                      ? "border-ok bg-ok-tint"
                      : isWrong
                        ? "border-bad bg-bad-tint"
                        : chosen === oi
                          ? "border-gold bg-gold-tint"
                          : "border-line bg-white"
                  } ${result ? "cursor-default" : ""}`}
                >
                  <input
                    type="radio"
                    name={`q-${exercise.id}`}
                    className="mt-[5px] accent-navy"
                    checked={chosen === oi}
                    disabled={Boolean(result) || !canAnswer}
                    onChange={() => setAnswers((a) => ({ ...a, [exercise.id]: oi }))}
                  />
                  <span className="min-w-0 grow break-words">{localized(locale, option.am, option.en)}</span>
                  {isCorrect ? (
                    <span className="flex flex-none items-center gap-1 text-[0.8rem] font-semibold text-ok">
                      <Icon name="check" /> {t("lesson.correctAnswer")}
                    </span>
                  ) : null}
                </label>
              );
            })}
          </fieldset>
        );
      })}

      {error ? (
        <p role="alert" className="mb-2 text-[0.88rem] font-medium text-bad">
          {t(error)}
        </p>
      ) : null}

      {result ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-navy px-3.5 py-1.5 text-[0.9rem] font-semibold text-white">
            {t("lesson.score")}: {result.score}/{result.total}
          </span>
          {canAnswer ? (
            <Button variant="ghost" size="sm" onClick={retry}>
              {t("lesson.retry")}
            </Button>
          ) : null}
        </div>
      ) : canAnswer ? (
        <Button size="sm" disabled={busy} onClick={check}>
          {busy ? t("common.pleaseWait") : t("lesson.checkAnswers")}
        </Button>
      ) : null}
    </div>
  );
}
