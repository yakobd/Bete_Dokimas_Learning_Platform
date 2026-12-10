"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { fieldClasses } from "@/components/ui/TextField";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const SAVE_AFTER_MS = 800;

/** Private notes, saved automatically a moment after typing stops. Only the writer can read them. */
export function MyNotesPane({ lessonId, userId, initial }: { lessonId: string; userId: string; initial: string }) {
  const t = useTranslations();
  const [body, setBody] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(initial);
  const saved = useRef(initial);

  async function save() {
    const text = latest.current;
    if (text === saved.current) return;
    setState("saving");
    const { error } = await createSupabaseBrowserClient()
      .from("student_notes")
      .upsert({ user_id: userId, lesson_id: lessonId, body: text }, { onConflict: "user_id,lesson_id" });
    if (error) {
      console.error(error);
      setState("error");
      return;
    }
    saved.current = text;
    setState(latest.current === text ? "saved" : "saving");
  }

  function onChange(value: string) {
    setBody(value);
    latest.current = value;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_AFTER_MS);
  }

  // Save what is left when leaving the lesson.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      void save();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return (
    <div>
      <textarea
        className={`${fieldClasses} mt-0 min-h-[180px]`}
        rows={8}
        maxLength={20000}
        value={body}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => void save()}
        placeholder={t("lesson.myNotesPh")}
      />
      <p className="mt-1.5 mb-0 text-[0.82rem] text-muted" aria-live="polite">
        {state === "saving"
          ? t("lesson.saving")
          : state === "saved"
            ? t("lesson.saved")
            : state === "error"
              ? t("common.errGeneric")
              : t("lesson.myNotesHint")}
      </p>
    </div>
  );
}
