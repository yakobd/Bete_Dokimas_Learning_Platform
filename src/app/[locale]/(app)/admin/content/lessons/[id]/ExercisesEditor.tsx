"use client";

import { useLocale } from "next-intl";
import { useState, type FormEvent } from "react";
import { BilingualFields } from "@/components/studio/BilingualFields";
import { DeleteButton, MoveButtons } from "@/components/studio/StudioControls";
import { must, mustChange, useStudio } from "@/components/studio/useStudio";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormAlert } from "@/components/ui/FormAlert";
import { Icon } from "@/components/ui/Icon";
import { fieldClasses } from "@/components/ui/TextField";
import { localized } from "@/lib/content/text";
import type { ExerciseOption, ExerciseRow } from "@/lib/content/types";
import { exerciseProblem, MAX_OPTIONS, MIN_OPTIONS, type ExerciseDraft } from "@/lib/content/validation";

export type EditorExercise = ExerciseRow & { correct_index: number | null };

const PROBLEM_MESSAGES = {
  question: "studio.errQuestion",
  optionCount: "studio.errOptionCount",
  optionText: "studio.errOptionText",
  answer: "studio.errPickAnswer",
} as const;

/** Multiple-choice questions. The correct answers are stored apart and never reach students. */
export function ExercisesEditor({ lessonId, exercises }: { lessonId: string; exercises: EditorExercise[] }) {
  const locale = useLocale();
  const { t } = useStudio();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const ids = exercises.map((exercise) => exercise.id);
  const positions = Object.fromEntries(exercises.map((exercise) => [exercise.id, exercise.position]));
  const nextPosition = exercises.reduce((max, exercise) => Math.max(max, exercise.position + 1), 0);

  return (
    <section className="mb-6">
      <h2 className="text-[1.1rem]">{t("lesson.tab_ex")}</h2>
      {exercises.length === 0 && editing !== "new" ? <p className="text-[0.9rem] text-muted">{t("lesson.noEx")}</p> : null}
      {exercises.map((exercise, index) =>
        editing === exercise.id ? (
          <ExerciseForm key={exercise.id} lessonId={lessonId} exercise={exercise} position={exercise.position} onDone={() => setEditing(null)} />
        ) : (
          <Card key={exercise.id} className="mb-3 p-4">
            <div className="mb-2 flex flex-wrap items-start gap-2">
              <b className="mr-auto min-w-0 basis-[200px] grow break-words text-navy">
                {index + 1}. {localized(locale, exercise.question_am, exercise.question_en)}
              </b>
              <MoveButtons
                table="exercises"
                ids={ids}
                positions={positions}
                index={index}
                label={localized(locale, exercise.question_am, exercise.question_en)}
              />
              <Button variant="ghost" size="sm" onClick={() => setEditing(exercise.id)}>
                <Icon name="edit" /> {t("studio.edit")}
              </Button>
            </div>
            <ol className="m-0 list-none space-y-1 p-0 text-[0.9rem]">
              {exercise.options.map((option, optionIndex) => {
                const correct = optionIndex === exercise.correct_index;
                return (
                  <li key={optionIndex} className={`flex items-start gap-2 ${correct ? "font-semibold text-ok" : "text-charcoal"}`}>
                    <Icon name={correct ? "check" : "circle"} className="mt-[3px]" />
                    <span className="break-words">{localized(locale, option.am, option.en)}</span>
                    {correct ? <span className="sr-only">({t("studio.correctAnswer")})</span> : null}
                  </li>
                );
              })}
            </ol>
            {exercise.correct_index === null ? <p className="mt-2 mb-0 text-[0.85rem] text-bad">{t("studio.errPickAnswer")}</p> : null}
          </Card>
        ),
      )}
      {editing === "new" ? (
        <ExerciseForm lessonId={lessonId} exercise={null} position={nextPosition} onDone={() => setEditing(null)} />
      ) : (
        <Button variant="ghost" size="sm" onClick={() => setEditing("new")} disabled={editing !== null}>
          + {t("studio.addExercise")}
        </Button>
      )}
    </section>
  );
}

function ExerciseForm({
  lessonId,
  exercise,
  position,
  onDone,
}: {
  lessonId: string;
  exercise: EditorExercise | null;
  position: number;
  onDone: () => void;
}) {
  const { run, busy, error, t } = useStudio();
  const [question, setQuestion] = useState({ am: exercise?.question_am ?? "", en: exercise?.question_en ?? "" });
  const [options, setOptions] = useState<ExerciseOption[]>(
    exercise?.options.map((option) => ({ ...option })) ?? [
      { am: "", en: "" },
      { am: "", en: "" },
    ],
  );
  const [correct, setCorrect] = useState<number | null>(exercise?.correct_index ?? null);
  const [problem, setProblem] = useState<keyof typeof PROBLEM_MESSAGES | null>(null);
  const groupName = `correct-${exercise?.id ?? "new"}`;

  function setOption(index: number, value: ExerciseOption) {
    setOptions((list) => list.map((option, i) => (i === index ? value : option)));
  }

  function removeOption(index: number) {
    setOptions((list) => list.filter((_, i) => i !== index));
    setCorrect((current) => (current === null || current === index ? null : current > index ? current - 1 : current));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft: ExerciseDraft = {
      question_am: question.am,
      question_en: question.en,
      options: options.map((option) => ({ am: option.am.trim(), en: option.en.trim() })),
      correct_index: correct,
    };
    const found = exerciseProblem(draft);
    setProblem(found);
    if (found || draft.correct_index === null) return;
    const answer = draft.correct_index;

    const values = { question_am: question.am.trim(), question_en: question.en.trim(), options: draft.options };
    const ok = await run(
      async (supabase) => {
        if (!exercise) {
          const id = crypto.randomUUID();
          must(await supabase.from("exercises").insert({ ...values, id, lesson_id: lessonId, position }));
          must(await supabase.from("exercise_keys").insert({ exercise_id: id, correct_index: answer }));
          return;
        }
        // The database refuses an answer past the last option at every moment,
        // so save in the order that keeps it valid in between.
        const saveOptions = async () =>
          mustChange(await supabase.from("exercises").update(values).eq("id", exercise.id).select("id"));
        const saveAnswer = async () =>
          must(await supabase.from("exercise_keys").upsert({ exercise_id: exercise.id, correct_index: answer }));
        if (draft.options.length >= exercise.options.length) {
          await saveOptions();
          await saveAnswer();
        } else {
          await saveAnswer();
          await saveOptions();
        }
      },
      { success: "studio.toastSaved" },
    );
    if (ok) onDone();
  }

  return (
    <Card className="mb-3 border-gold p-4">
      <form onSubmit={onSubmit}>
        <BilingualFields label={t("studio.question")} name={`q-${exercise?.id ?? "new"}`} value={question} onChange={setQuestion} rows={2} maxLength={1000} />
        <fieldset className="mb-3.5 border-0 p-0">
          <legend className="mb-1 text-[0.88rem] font-semibold text-navy">{t("studio.options")}</legend>
          <p className="mt-0 mb-2 text-[0.82rem] text-muted">{t("studio.optionsHint")}</p>
          {options.map((option, index) => (
            <div key={index} className="mb-2.5 flex items-start gap-2 rounded-xl border border-line p-2.5">
              <input
                type="radio"
                name={groupName}
                checked={correct === index}
                onChange={() => setCorrect(index)}
                aria-label={`${t("studio.correctAnswer")} ${index + 1}`}
                className="mt-4 h-[18px] w-[18px] flex-none accent-ok"
              />
              <div className="grid min-w-0 grow gap-2 md:grid-cols-2">
                <input
                  className={`${fieldClasses} mt-0`}
                  lang="am"
                  value={option.am}
                  maxLength={300}
                  placeholder={t("studio.inAmharic", { field: `${t("studio.option")} ${index + 1}` })}
                  aria-label={t("studio.inAmharic", { field: `${t("studio.option")} ${index + 1}` })}
                  onChange={(event) => setOption(index, { ...option, am: event.target.value })}
                />
                <input
                  className={`${fieldClasses} mt-0`}
                  lang="en"
                  value={option.en}
                  maxLength={300}
                  placeholder={t("studio.inEnglish", { field: `${t("studio.option")} ${index + 1}` })}
                  aria-label={t("studio.inEnglish", { field: `${t("studio.option")} ${index + 1}` })}
                  onChange={(event) => setOption(index, { ...option, en: event.target.value })}
                />
              </div>
              <button
                type="button"
                onClick={() => removeOption(index)}
                disabled={options.length <= MIN_OPTIONS}
                aria-label={`${t("studio.removeOption")} ${index + 1}`}
                className="mt-2.5 grid h-8 w-8 flex-none place-items-center rounded-full border border-line bg-white text-bad disabled:opacity-30"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
          ))}
          {options.length < MAX_OPTIONS ? (
            <Button variant="ghost" size="sm" onClick={() => setOptions((list) => [...list, { am: "", en: "" }])}>
              + {t("studio.addOption")}
            </Button>
          ) : null}
        </fieldset>
        {problem ? <FormAlert tone="error">{t(PROBLEM_MESSAGES[problem])}</FormAlert> : null}
        {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="gold" size="sm" disabled={busy}>
            {busy ? t("common.pleaseWait") : t("common.save")}
          </Button>
          <Button variant="ghost" size="sm" onClick={onDone} disabled={busy}>
            {t("common.cancel")}
          </Button>
        </div>
      </form>
      {exercise ? (
        <div className="mt-3">
          <DeleteButton
            label={t("studio.deleteExercise")}
            onDelete={async () => {
              const ok = await run(
                async (supabase) => {
                  mustChange(await supabase.from("exercises").delete().eq("id", exercise.id).select("id"));
                },
                { success: "studio.toastDeleted" },
              );
              if (ok) onDone();
              return ok;
            }}
          />
        </div>
      ) : null}
    </Card>
  );
}
