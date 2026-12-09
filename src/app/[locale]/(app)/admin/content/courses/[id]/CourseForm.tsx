"use client";

import { useLocale } from "next-intl";
import { useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { BilingualFields } from "@/components/studio/BilingualFields";
import { SlugField } from "@/components/studio/SlugField";
import { must, mustChange, useStudio } from "@/components/studio/useStudio";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormAlert } from "@/components/ui/FormAlert";
import { fieldClasses } from "@/components/ui/TextField";
import { localized } from "@/lib/content/text";
import type { CourseRow, CourseTypeRow, InstructorRow } from "@/lib/content/types";
import { isValidSlug, linesToList, listToLines, slugify } from "@/lib/content/validation";

export function CourseForm({
  course,
  types,
  instructors,
  nextPosition,
  presetType,
}: {
  course: CourseRow | null;
  types: Pick<CourseTypeRow, "id" | "title_am" | "title_en">[];
  instructors: Pick<InstructorRow, "id" | "name_am" | "name_en">[];
  nextPosition: number;
  presetType?: string;
}) {
  const locale = useLocale();
  const router = useRouter();
  const { run, busy, error, t } = useStudio();
  const [typeId, setTypeId] = useState(course?.type_id ?? presetType ?? types[0]?.id ?? "");
  const [instructorId, setInstructorId] = useState(course?.instructor_id ?? instructors[0]?.id ?? "");
  const [title, setTitle] = useState({ am: course?.title_am ?? "", en: course?.title_en ?? "" });
  const [slug, setSlug] = useState(course?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(course));
  const [summary, setSummary] = useState({ am: course?.summary_am ?? "", en: course?.summary_en ?? "" });
  const [about, setAbout] = useState({ am: course?.about_am ?? "", en: course?.about_en ?? "" });
  const [outcomes, setOutcomes] = useState({
    am: listToLines(course?.outcomes_am ?? []),
    en: listToLines(course?.outcomes_en ?? []),
  });
  const [sequential, setSequential] = useState(course?.sequential ?? true);
  const [problem, setProblem] = useState<"slug" | "outcomes" | null>(null);
  const shownSlug = slugTouched ? slug : slugify(title.en);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcomesAm = linesToList(outcomes.am);
    const outcomesEn = linesToList(outcomes.en);
    if (!isValidSlug(shownSlug)) {
      setProblem("slug");
      return;
    }
    if (outcomesAm.length !== outcomesEn.length) {
      setProblem("outcomes");
      return;
    }
    setProblem(null);

    const values = {
      type_id: typeId,
      instructor_id: instructorId,
      slug: shownSlug,
      title_am: title.am.trim(),
      title_en: title.en.trim(),
      summary_am: summary.am.trim(),
      summary_en: summary.en.trim(),
      about_am: about.am.trim(),
      about_en: about.en.trim(),
      outcomes_am: outcomesAm,
      outcomes_en: outcomesEn,
      sequential,
    };
    const newId = course ? null : crypto.randomUUID();
    const ok = await run(
      async (supabase) => {
        if (course) {
          mustChange(await supabase.from("courses").update(values).eq("id", course.id).select("id"));
        } else {
          must(await supabase.from("courses").insert({ ...values, id: newId, position: nextPosition }));
        }
      },
      { success: "studio.toastSaved", refresh: Boolean(course) },
    );
    if (ok && newId) router.replace(`/admin/content/courses/${newId}`);
  }

  const selectLabel = "mb-3.5 block text-[0.88rem] font-semibold text-navy";

  return (
    <Card>
      <form onSubmit={onSubmit}>
        <div className="grid gap-x-4 md:grid-cols-2">
          <label className={selectLabel}>
            {t("studio.courseType")}
            <select className={fieldClasses} value={typeId} onChange={(event) => setTypeId(event.target.value)} required>
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {localized(locale, type.title_am, type.title_en)}
                </option>
              ))}
            </select>
          </label>
          <label className={selectLabel}>
            {t("course.instructor")}
            <select
              className={fieldClasses}
              value={instructorId}
              onChange={(event) => setInstructorId(event.target.value)}
              required
            >
              {instructors.map((instructor) => (
                <option key={instructor.id} value={instructor.id}>
                  {localized(locale, instructor.name_am, instructor.name_en)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <BilingualFields label={t("studio.title")} name="title" value={title} onChange={setTitle} maxLength={160} />
        <SlugField
          value={shownSlug}
          onChange={(value) => {
            setSlugTouched(true);
            setSlug(value);
          }}
        />
        <BilingualFields
          label={t("studio.summary")}
          name="summary"
          value={summary}
          onChange={setSummary}
          rows={2}
          optional
          maxLength={300}
          hint={t("studio.summaryHint")}
        />
        <BilingualFields label={t("course.about")} name="about" value={about} onChange={setAbout} rows={5} optional maxLength={5000} />
        <BilingualFields
          label={t("course.youLearn")}
          name="outcomes"
          value={outcomes}
          onChange={setOutcomes}
          rows={4}
          optional
          hint={t("studio.outcomesHint")}
        />
        <label className="mb-3.5 flex items-start gap-2.5 text-[0.9rem] text-charcoal">
          <input
            type="checkbox"
            checked={sequential}
            onChange={(event) => setSequential(event.target.checked)}
            className="mt-1 h-4 w-4 flex-none accent-navy"
          />
          <span>
            <b className="block text-navy">{t("studio.sequential")}</b>
            <small className="text-muted">{t("studio.sequentialHint")}</small>
          </span>
        </label>
        {problem ? <FormAlert tone="error">{t(problem === "slug" ? "studio.errSlug" : "studio.errOutcomes")}</FormAlert> : null}
        {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
        <Button type="submit" variant="gold" disabled={busy}>
          {busy ? t("common.pleaseWait") : course ? t("common.save") : t("studio.createCourse")}
        </Button>
      </form>
    </Card>
  );
}
