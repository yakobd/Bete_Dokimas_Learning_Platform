"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { BilingualFields } from "@/components/studio/BilingualFields";
import { SlugField } from "@/components/studio/SlugField";
import { DeleteButton } from "@/components/studio/StudioControls";
import { must, mustChange, useStudio } from "@/components/studio/useStudio";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormAlert } from "@/components/ui/FormAlert";
import { Icon } from "@/components/ui/Icon";
import { COURSE_TYPE_ICONS, courseTypeIcon } from "@/lib/content/icons";
import type { CourseTypeRow } from "@/lib/content/types";
import { isValidSlug, slugify } from "@/lib/content/validation";

export function CourseTypeForm({
  type,
  nextPosition,
  courseCount,
}: {
  type: CourseTypeRow | null;
  nextPosition: number;
  courseCount: number;
}) {
  const { run, busy, error, setError, t } = useStudio();
  const router = useRouter();
  const [title, setTitle] = useState({ am: type?.title_am ?? "", en: type?.title_en ?? "" });
  const [description, setDescription] = useState({ am: type?.description_am ?? "", en: type?.description_en ?? "" });
  const [slug, setSlug] = useState(type?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(type));
  const [icon, setIcon] = useState(courseTypeIcon(type?.icon ?? "book"));
  const shownSlug = slugTouched ? slug : slugify(title.en);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidSlug(shownSlug)) {
      setError(null);
      setSlugTouched(true);
      setSlug(shownSlug);
      document.getElementById("slug")?.focus();
      return;
    }
    const values = {
      slug: shownSlug,
      icon,
      title_am: title.am.trim(),
      title_en: title.en.trim(),
      description_am: description.am.trim(),
      description_en: description.en.trim(),
    };
    const ok = await run(
      async (supabase) => {
        if (type) {
          mustChange(await supabase.from("course_types").update(values).eq("id", type.id).select("id"));
        } else {
          must(await supabase.from("course_types").insert({ ...values, position: nextPosition }));
        }
      },
      { success: "studio.toastSaved", refresh: Boolean(type) },
    );
    if (ok && !type) router.push("/admin/content");
  }

  return (
    <>
      <Card className="max-w-[860px]">
        <form onSubmit={onSubmit} noValidate={false}>
          <BilingualFields label={t("studio.title")} name="title" value={title} onChange={setTitle} maxLength={120} />
          <SlugField value={shownSlug} onChange={(value) => { setSlugTouched(true); setSlug(value); }} />
          <BilingualFields
            label={t("studio.description")}
            name="description"
            value={description}
            onChange={setDescription}
            rows={3}
            optional
          />
          <fieldset className="mb-3.5 border-0 p-0">
            <legend className="mb-1.5 text-[0.88rem] font-semibold text-navy">{t("studio.icon")}</legend>
            <div className="flex flex-wrap gap-2">
              {COURSE_TYPE_ICONS.map((name) => (
                <label
                  key={name}
                  className={`grid h-11 w-11 cursor-pointer place-items-center rounded-xl border-[1.5px] ${
                    icon === name ? "border-gold bg-gold-tint text-navy" : "border-line bg-white text-muted"
                  }`}
                >
                  <input type="radio" name="icon" value={name} checked={icon === name} onChange={() => setIcon(name)} className="sr-only" />
                  <Icon name={name} className="h-6 w-6" />
                  <span className="sr-only">{name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
          <Button type="submit" variant="gold" disabled={busy}>
            {busy ? t("common.pleaseWait") : t("common.save")}
          </Button>
        </form>
      </Card>

      {type ? (
        <div className="mt-6 max-w-[860px]">
          <h2 className="text-[1.05rem]">{t("studio.dangerZone")}</h2>
          {courseCount > 0 ? (
            <p className="text-[0.9rem] text-muted">{t("studio.typeHasCourses", { n: courseCount })}</p>
          ) : (
            <DeleteButton
              label={t("studio.deleteType")}
              onDelete={async () => {
                const ok = await run(
                  async (supabase) => {
                    mustChange(await supabase.from("course_types").delete().eq("id", type.id).select("id"));
                  },
                  { success: "studio.toastDeleted", refresh: false },
                );
                if (ok) router.push("/admin/content");
                return ok;
              }}
            />
          )}
        </div>
      ) : null}
    </>
  );
}
