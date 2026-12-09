"use client";

import { useLocale } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { BilingualFields } from "@/components/studio/BilingualFields";
import { DeleteButton, MoveButtons, PublishToggle } from "@/components/studio/StudioControls";
import { lessonFilePaths, must, mustChange, removeStorageFiles, useStudio } from "@/components/studio/useStudio";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormAlert } from "@/components/ui/FormAlert";
import { Icon } from "@/components/ui/Icon";
import { localized } from "@/lib/content/text";
import { formatDuration } from "@/lib/content/validation";

export type OutlineLesson = {
  id: string;
  title_am: string;
  title_en: string;
  duration_seconds: number;
  position: number;
  published: boolean;
  hasVideo: boolean;
  exercises: number;
  hasAssignment: boolean;
};

export type OutlinePhase = {
  id: string;
  title_am: string;
  title_en: string;
  position: number;
  lessons: OutlineLesson[];
};

/** Phases and their lessons. Lesson details are edited on each lesson's page. */
export function OutlineEditor({ courseId, phases }: { courseId: string; phases: OutlinePhase[] }) {
  const { t } = useStudio();
  const phaseIds = phases.map((phase) => phase.id);
  const phasePositions = Object.fromEntries(phases.map((phase) => [phase.id, phase.position]));
  const nextPhasePosition = phases.reduce((max, phase) => Math.max(max, phase.position + 1), 0);

  return (
    <div>
      {phases.length === 0 ? <EmptyState>{t("studio.noPhases")}</EmptyState> : null}
      {phases.map((phase, index) => (
        <PhaseCard key={phase.id} phase={phase} number={index + 1} phaseIds={phaseIds} positions={phasePositions} index={index} />
      ))}
      <AddPhase courseId={courseId} position={nextPhasePosition} />
    </div>
  );
}

function PhaseCard({
  phase,
  number,
  phaseIds,
  positions,
  index,
}: {
  phase: OutlinePhase;
  number: number;
  phaseIds: string[];
  positions: Record<string, number>;
  index: number;
}) {
  const locale = useLocale();
  const { run, busy, error, t } = useStudio();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState({ am: phase.title_am, en: phase.title_en });
  const phaseTitle = localized(locale, phase.title_am, phase.title_en);
  const lessonIds = phase.lessons.map((lesson) => lesson.id);
  const lessonPositions = Object.fromEntries(phase.lessons.map((lesson) => [lesson.id, lesson.position]));

  async function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await run(
      async (supabase) => {
        mustChange(
          await supabase
            .from("phases")
            .update({ title_am: title.am.trim(), title_en: title.en.trim() })
            .eq("id", phase.id)
            .select("id"),
        );
      },
      { success: "studio.toastSaved" },
    );
    if (ok) setEditing(false);
  }

  return (
    <Card className="mb-3.5 p-4">
      <div className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <h3 className="m-0 mr-auto min-w-0 text-[1rem] break-words">
          <span className="text-gold-deep">
            {t("course.phase")} {number}:
          </span>{" "}
          {phaseTitle}
        </h3>
        <MoveButtons table="phases" ids={phaseIds} positions={positions} index={index} label={phaseTitle} />
        <Button variant="ghost" size="sm" onClick={() => setEditing((on) => !on)} aria-expanded={editing}>
          <Icon name="edit" /> {t("studio.rename")}
        </Button>
      </div>

      {editing ? (
        <form onSubmit={rename} className="mb-3 rounded-xl bg-cream p-3">
          <BilingualFields label={t("studio.title")} name={`phase-${phase.id}`} value={title} onChange={setTitle} maxLength={160} />
          {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="gold" size="sm" disabled={busy}>
              {t("common.save")}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
              {t("common.cancel")}
            </Button>
          </div>
          <div className="mt-3">
            {phase.lessons.some((lesson) => lesson.published) ? (
              <p className="m-0 text-[0.85rem] text-muted">{t("studio.unpublishLessonsFirst")}</p>
            ) : (
              <DeleteButton
                label={t("studio.deletePhase")}
                warning={t("studio.deletePhaseWarning", { n: phase.lessons.length })}
                onDelete={() =>
                  run(
                    async (supabase) => {
                      const files = await lessonFilePaths(supabase, { phaseId: phase.id });
                      mustChange(await supabase.from("phases").delete().eq("id", phase.id).select("id"));
                      await removeStorageFiles(supabase, "lesson-files", files);
                    },
                    { success: "studio.toastDeleted" },
                  )
                }
              />
            )}
          </div>
        </form>
      ) : null}

      {phase.lessons.length === 0 ? <p className="my-2 text-[0.88rem] text-muted">{t("studio.noLessons")}</p> : null}
      <ul className="m-0 list-none p-0">
        {phase.lessons.map((lesson, lessonIndex) => {
          const lessonTitle = localized(locale, lesson.title_am, lesson.title_en);
          return (
            <li
              key={lesson.id}
              className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-l-2 border-gold-tint py-2 pl-2.5"
            >
              <Link href={`/admin/content/lessons/${lesson.id}`} className="mr-auto min-w-0 basis-[220px] grow no-underline">
                <span className="flex items-start gap-1.5 font-semibold text-navy">
                  <Icon name="play" className="mt-[3px] text-gold-deep" />
                  <span className="break-words">{lessonTitle}</span>
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 pl-6 text-[0.8rem] text-muted">
                  <span>{formatDuration(lesson.duration_seconds)}</span>
                  <span>
                    · {lesson.exercises} {t("admin.exN")}
                  </span>
                  {lesson.hasAssignment ? <span>· {t("admin.hasAssign")}</span> : null}
                  {!lesson.hasVideo ? <Badge tone="warn">{t("studio.noVideo")}</Badge> : null}
                </span>
              </Link>
              <PublishToggle table="lessons" id={lesson.id} published={lesson.published} />
              <MoveButtons table="lessons" ids={lessonIds} positions={lessonPositions} index={lessonIndex} label={lessonTitle} />
            </li>
          );
        })}
      </ul>
      <AddLesson phaseId={phase.id} position={phase.lessons.reduce((max, l) => Math.max(max, l.position + 1), 0)} />
    </Card>
  );
}

function AddPhase({ courseId, position }: { courseId: string; position: number }) {
  const { run, busy, error, t } = useStudio();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState({ am: "", en: "" });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await run(
      async (supabase) => {
        must(
          await supabase
            .from("phases")
            .insert({ course_id: courseId, title_am: title.am.trim(), title_en: title.en.trim(), position }),
        );
      },
      { success: "studio.toastPhaseAdded" },
    );
    if (ok) {
      setTitle({ am: "", en: "" });
      setOpen(false);
    }
  }

  if (!open) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        + {t("studio.addPhase")}
      </Button>
    );
  }
  return (
    <Card className="p-4">
      <form onSubmit={onSubmit}>
        <h3 className="mt-0 text-[1rem]">{t("studio.addPhase")}</h3>
        <BilingualFields label={t("studio.title")} name="new-phase" value={title} onChange={setTitle} maxLength={160} />
        {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="gold" size="sm" disabled={busy}>
            {t("common.add")}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            {t("common.cancel")}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** A new lesson starts as a draft with a title; the lesson page adds the rest. */
function AddLesson({ phaseId, position }: { phaseId: string; position: number }) {
  const router = useRouter();
  const { run, busy, error, t } = useStudio();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState({ am: "", en: "" });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = crypto.randomUUID();
    const ok = await run(
      async (supabase) => {
        // course_id is filled in from the phase by the database.
        must(
          await supabase
            .from("lessons")
            .insert({ id, phase_id: phaseId, title_am: title.am.trim(), title_en: title.en.trim(), position }),
        );
      },
      { success: "toast.toastLessonAdded", refresh: false },
    );
    if (ok) router.push(`/admin/content/lessons/${id}`);
  }

  if (!open) {
    return (
      <button type="button" className="mt-1.5 cursor-pointer border-0 bg-transparent p-0 text-[0.88rem] font-semibold text-gold-deep" onClick={() => setOpen(true)}>
        + {t("admin.addLesson")}
      </button>
    );
  }
  return (
    <form onSubmit={onSubmit} className="mt-2 rounded-xl bg-cream p-3">
      <BilingualFields label={t("studio.title")} name={`new-lesson-${phaseId}`} value={title} onChange={setTitle} maxLength={160} />
      {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="gold" size="sm" disabled={busy}>
          {t("common.add")}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          {t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}
