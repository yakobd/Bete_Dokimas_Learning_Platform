"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { loadYouTubeApi, YT_STATE, type YTPlayer } from "@/lib/youtubeApi";

export type ProgressReport = { watched: number; duration: number; position: number; completed: boolean };

const REPORT_EVERY_MS = 10_000;

/**
 * The lesson video. Reports the player position to record_progress() every
 * 10 seconds while playing, and on pause, end, tab switch and leaving the
 * page. The database decides how much of that counts as watched (decision
 * 20), so the player is kept at normal speed. Give it key={videoId}.
 */
export function LessonPlayer({
  lessonId,
  videoId,
  startAt,
  onReport,
}: {
  lessonId: string;
  videoId: string;
  startAt: number;
  onReport: (report: ProgressReport) => void;
}) {
  const t = useTranslations();
  const holder = useRef<HTMLDivElement>(null);
  const reportRef = useRef(onReport);
  const [problem, setProblem] = useState(false);
  const [speedNote, setSpeedNote] = useState(false);

  useEffect(() => {
    reportRef.current = onReport;
  }, [onReport]);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let player: YTPlayer | null = null;
    let ready = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;
    // One report at a time, in order.
    let queue: Promise<void> = Promise.resolve();

    const report = () => {
      if (!player || !ready) return;
      const position = player.getCurrentTime();
      const duration = player.getDuration();
      queue = queue.then(async () => {
        const { data, error } = await supabase.rpc("record_progress", {
          p_lesson: lessonId,
          p_position: Math.max(0, position),
          p_duration: Math.max(0, duration),
        });
        if (error) {
          console.error("record_progress failed:", error.message);
          return;
        }
        if (!cancelled && data) {
          const d = data as Record<string, number | boolean>;
          reportRef.current({
            watched: Number(d.watched),
            duration: Number(d.duration),
            position: Number(d.position),
            completed: Boolean(d.completed),
          });
        }
      });
    };

    const startTimer = () => {
      if (!timer) timer = setInterval(report, REPORT_EVERY_MS);
    };
    const stopTimer = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") report();
    };

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !holder.current) return;
        const target = document.createElement("div");
        holder.current.replaceChildren(target);
        player = new YT.Player(target, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          playerVars: { rel: 0, playsinline: 1, start: Math.max(0, Math.floor(startAt)) },
          events: {
            onReady: () => {
              ready = true;
              // The first report only starts the clock on the server.
              report();
            },
            onStateChange: (event) => {
              if (event.data === YT_STATE.PLAYING) {
                report();
                startTimer();
              } else if (event.data === YT_STATE.PAUSED || event.data === YT_STATE.ENDED) {
                stopTimer();
                report();
              }
            },
            onPlaybackRateChange: (event) => {
              if (event.data !== undefined && event.data !== 1) {
                event.target.setPlaybackRate(1);
                setSpeedNote(true);
              }
            },
            onError: () => {
              if (!cancelled) setProblem(true);
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) setProblem(true);
      });

    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stopTimer();
      report();
      cancelled = true;
      // Let the last report read the player before it goes.
      const last = player;
      queue.finally(() => last?.destroy());
    };
    // startAt is only used when the player is created.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId, videoId]);

  return (
    <div>
      <div
        ref={holder}
        className="aspect-video w-full overflow-hidden rounded-[14px] bg-navy [&_iframe]:h-full [&_iframe]:w-full"
      />
      {problem ? (
        <p role="alert" className="mt-2 mb-0 text-[0.88rem] font-medium text-bad">
          {t("lesson.videoProblem")}
        </p>
      ) : null}
      {speedNote ? <p className="mt-2 mb-0 text-[0.85rem] text-muted">{t("lesson.speedNote")}</p> : null}
    </div>
  );
}
