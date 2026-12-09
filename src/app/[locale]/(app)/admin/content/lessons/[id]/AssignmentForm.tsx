"use client";

import { useState, type FormEvent } from "react";
import { BilingualFields } from "@/components/studio/BilingualFields";
import { DeleteButton } from "@/components/studio/StudioControls";
import { must, mustChange, useStudio } from "@/components/studio/useStudio";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormAlert } from "@/components/ui/FormAlert";
import type { AssignmentRow } from "@/lib/content/types";

/** The lesson's assignment prompt (at most one per lesson). */
export function AssignmentForm({ lessonId, assignment }: { lessonId: string; assignment: AssignmentRow | null }) {
  const { run, busy, error, t } = useStudio();
  const [open, setOpen] = useState(Boolean(assignment));
  const [prompt, setPrompt] = useState({ am: assignment?.prompt_am ?? "", en: assignment?.prompt_en ?? "" });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(
      async (supabase) => {
        must(
          await supabase
            .from("assignments")
            .upsert({ lesson_id: lessonId, prompt_am: prompt.am.trim(), prompt_en: prompt.en.trim() }),
        );
      },
      { success: "studio.toastSaved" },
    );
  }

  return (
    <section className="mb-6">
      <h2 className="text-[1.1rem]">{t("lesson.tab_assign")}</h2>
      {!open ? (
        <>
          <p className="text-[0.9rem] text-muted">{t("lesson.noAssign")}</p>
          <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
            + {t("studio.addAssignment")}
          </Button>
        </>
      ) : (
        <Card className="p-4">
          <form onSubmit={onSubmit}>
            <BilingualFields label={t("studio.assignmentPrompt")} name="prompt" value={prompt} onChange={setPrompt} rows={4} maxLength={4000} />
            {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="gold" size="sm" disabled={busy}>
                {busy ? t("common.pleaseWait") : t("common.save")}
              </Button>
              {!assignment ? (
                <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                  {t("common.cancel")}
                </Button>
              ) : null}
            </div>
          </form>
          {assignment ? (
            <div className="mt-3">
              <DeleteButton
                label={t("studio.deleteAssignment")}
                onDelete={async () => {
                  const ok = await run(
                    async (supabase) => {
                      mustChange(await supabase.from("assignments").delete().eq("lesson_id", lessonId).select("lesson_id"));
                    },
                    { success: "studio.toastDeleted" },
                  );
                  if (ok) {
                    setPrompt({ am: "", en: "" });
                    setOpen(false);
                  }
                  return ok;
                }}
              />
            </div>
          ) : null}
        </Card>
      )}
    </section>
  );
}
