"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { BilingualFields } from "@/components/studio/BilingualFields";
import { DeleteButton } from "@/components/studio/StudioControls";
import { must, mustChange, useStudio } from "@/components/studio/useStudio";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormAlert } from "@/components/ui/FormAlert";
import { fieldClasses } from "@/components/ui/TextField";
import type { InstructorRow } from "@/lib/content/types";

export type TeacherOption = { id: string; full_name: string | null; email: string | null };

export function InstructorForm({
  instructor,
  teachers,
  courseCount,
}: {
  instructor: InstructorRow | null;
  teachers: TeacherOption[];
  courseCount: number;
}) {
  const { run, busy, error, t } = useStudio();
  const router = useRouter();
  const [name, setName] = useState({ am: instructor?.name_am ?? "", en: instructor?.name_en ?? "" });
  const [role, setRole] = useState({ am: instructor?.role_am ?? "", en: instructor?.role_en ?? "" });
  const [bio, setBio] = useState({ am: instructor?.bio_am ?? "", en: instructor?.bio_en ?? "" });
  const [userId, setUserId] = useState(instructor?.user_id ?? "");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = {
      name_am: name.am.trim(),
      name_en: name.en.trim(),
      role_am: role.am.trim(),
      role_en: role.en.trim(),
      bio_am: bio.am.trim(),
      bio_en: bio.en.trim(),
      user_id: userId || null,
    };
    // A new card gets its id here, so the page can open it without reading it back.
    const newId = instructor ? null : crypto.randomUUID();
    const ok = await run(
      async (supabase) => {
        if (instructor) {
          mustChange(await supabase.from("instructors").update(values).eq("id", instructor.id).select("id"));
        } else {
          must(await supabase.from("instructors").insert({ ...values, id: newId }));
        }
      },
      { success: "studio.toastSaved", refresh: Boolean(instructor) },
    );
    if (ok && newId) router.replace(`/admin/content/instructors/${newId}`);
  }

  return (
    <>
      <Card className="max-w-[860px]">
        <form onSubmit={onSubmit}>
          <BilingualFields label={t("common.name")} name="name" value={name} onChange={setName} maxLength={120} />
          <BilingualFields
            label={t("studio.instructorRole")}
            name="role"
            value={role}
            onChange={setRole}
            optional
            maxLength={120}
            hint={t("studio.instructorRoleHint")}
          />
          <BilingualFields label={t("studio.bio")} name="bio" value={bio} onChange={setBio} rows={4} optional />
          <label className="mb-3.5 block text-[0.88rem] font-semibold text-navy">
            {t("studio.linkedAccount")}
            <select className={fieldClasses} value={userId} onChange={(event) => setUserId(event.target.value)}>
              <option value="">{t("studio.noAccount")}</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.full_name || teacher.email}
                  {teacher.full_name && teacher.email ? ` (${teacher.email})` : ""}
                </option>
              ))}
            </select>
            <small className="mt-1 block font-normal text-muted">{t("studio.linkedAccountHint")}</small>
          </label>
          {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
          <Button type="submit" variant="gold" disabled={busy}>
            {busy ? t("common.pleaseWait") : t("common.save")}
          </Button>
        </form>
      </Card>

      {instructor ? (
        <div className="mt-6 max-w-[860px]">
          <h2 className="text-[1.05rem]">{t("studio.dangerZone")}</h2>
          {courseCount > 0 ? (
            <p className="text-[0.9rem] text-muted">{t("studio.instructorHasCourses", { n: courseCount })}</p>
          ) : (
            <DeleteButton
              label={t("studio.deleteInstructor")}
              onDelete={async () => {
                const ok = await run(
                  async (supabase) => {
                    mustChange(await supabase.from("instructors").delete().eq("id", instructor.id).select("id"));
                    if (instructor.photo_path) await supabase.storage.from("public-media").remove([instructor.photo_path]);
                  },
                  { success: "studio.toastDeleted", refresh: false },
                );
                if (ok) router.push("/admin/content/instructors");
                return ok;
              }}
            />
          )}
        </div>
      ) : null}
    </>
  );
}
