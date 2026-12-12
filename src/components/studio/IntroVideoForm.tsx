"use client";

import { useState, type FormEvent } from "react";
import { must, mustChange, useStudio } from "@/components/studio/useStudio";
import { YouTubeCheck } from "@/components/studio/YouTubeCheck";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormAlert } from "@/components/ui/FormAlert";
import { TextField } from "@/components/ui/TextField";
import { parseYouTubeId } from "@/lib/youtube";

const ignoreDuration = () => {};

/**
 * The public intro videos (decision 23): a course's (admins) or the home
 * page's (super admin; the database refuses anyone else). Amharic and
 * English YouTube links; both empty removes the course's video.
 */
export function IntroVideoForm({
  target,
  initial,
}: {
  target: { kind: "course"; courseId: string } | { kind: "site" };
  initial: { am: string | null; en: string | null };
}) {
  const { run, busy, error, t } = useStudio();
  const [input, setInput] = useState({ am: initial.am ?? "", en: initial.en ?? "" });
  const [problem, setProblem] = useState(false);

  const ids = {
    am: input.am.trim() ? parseYouTubeId(input.am) : null,
    en: input.en.trim() ? parseYouTubeId(input.en) : null,
  };
  const invalid = {
    am: input.am.trim() !== "" && !ids.am,
    en: input.en.trim() !== "" && !ids.en,
  };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalid.am || invalid.en) {
      setProblem(true);
      return;
    }
    setProblem(false);
    await run(
      async (supabase) => {
        if (target.kind === "site") {
          mustChange(
            await supabase
              .from("site_settings")
              .update({ intro_video_am: ids.am, intro_video_en: ids.en })
              .eq("id", true)
              .select("id"),
          );
        } else if (!ids.am && !ids.en) {
          must(await supabase.from("course_intro_videos").delete().eq("course_id", target.courseId));
        } else {
          must(
            await supabase
              .from("course_intro_videos")
              .upsert({ course_id: target.courseId, video_am: ids.am, video_en: ids.en }),
          );
        }
      },
      { success: "studio.toastSaved" },
    );
  }

  return (
    <Card className="mb-4">
      <form onSubmit={onSubmit}>
        <h3 className="mb-1 text-[1rem]">{t(target.kind === "site" ? "studio.siteVideo" : "studio.introVideo")}</h3>
        <p className="mb-3 text-[0.86rem] text-muted">
          {t(target.kind === "site" ? "studio.siteVideoHint" : "studio.introVideoHint")}
        </p>
        {(["am", "en"] as const).map((lang) => (
          <div key={lang}>
            <TextField
              label={t(lang === "am" ? "studio.introAm" : "studio.introEn")}
              name={`intro-${lang}`}
              lang="en"
              dir="ltr"
              value={input[lang]}
              placeholder="https://youtu.be/…"
              autoComplete="off"
              spellCheck={false}
              hint={ids[lang] ? `${t("studio.videoId")}: ${ids[lang]}` : undefined}
              error={invalid[lang] ? t("admin.badYt") : undefined}
              onChange={(event) => setInput((current) => ({ ...current, [lang]: event.target.value }))}
            />
            {ids[lang] ? <YouTubeCheck key={ids[lang]} videoId={ids[lang]} onDuration={ignoreDuration} /> : null}
          </div>
        ))}
        {problem ? <FormAlert tone="error">{t("admin.badYt")}</FormAlert> : null}
        {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
        <Button type="submit" variant="gold" disabled={busy}>
          {busy ? t("common.pleaseWait") : t("common.save")}
        </Button>
      </form>
    </Card>
  );
}
