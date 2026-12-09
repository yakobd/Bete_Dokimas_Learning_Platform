"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

// The parts of the YouTube IFrame Player API used here.
type YTPlayer = { getDuration(): number; destroy(): void };
type YTEvent = { target: YTPlayer; data?: number };
type YTNamespace = {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, number | string>;
      events?: { onReady?: (event: YTEvent) => void; onError?: (event: YTEvent) => void };
    },
  ) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        if (window.YT) resolve(window.YT);
      };
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        apiPromise = null;
        reject(new Error("youtube_api"));
      };
      document.head.appendChild(script);
    });
  }
  return apiPromise;
}

export type YouTubeProblem = "notFound" | "notEmbeddable" | "offline";

/**
 * Shows the video so the admin can see it is the right one, and reports its
 * length (seconds) from the player. Errors 100/101/150 mean private, deleted
 * or not embeddable: students would not be able to watch it either.
 * Give it key={videoId} so a new video starts with a clean slate.
 */
export function YouTubeCheck({
  videoId,
  onDuration,
}: {
  videoId: string;
  onDuration: (seconds: number) => void;
}) {
  const t = useTranslations();
  const holder = useRef<HTMLDivElement>(null);
  const report = useRef(onDuration);
  const [problem, setProblem] = useState<YouTubeProblem | null>(null);

  useEffect(() => {
    report.current = onDuration;
  }, [onDuration]);

  useEffect(() => {
    let player: YTPlayer | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !holder.current) return;
        // The API replaces the element it is given, so give it a child React does not manage.
        const target = document.createElement("div");
        holder.current.replaceChildren(target);
        player = new YT.Player(target, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          playerVars: { rel: 0, playsinline: 1 },
          events: {
            onReady: (event) => {
              let tries = 0;
              // The length is sometimes 0 for a moment after "ready".
              timer = setInterval(() => {
                const seconds = event.target.getDuration();
                tries += 1;
                if (seconds > 0 || tries > 20) {
                  if (timer) clearInterval(timer);
                  if (seconds > 0 && !cancelled) report.current(Math.round(seconds));
                }
              }, 250);
            },
            onError: (event) => {
              if (cancelled) return;
              setProblem(event.data === 101 || event.data === 150 ? "notEmbeddable" : "notFound");
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) setProblem("offline");
      });

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      player?.destroy();
    };
  }, [videoId]);

  return (
    <div className="mb-3.5">
      <div
        ref={holder}
        className="aspect-video w-full max-w-[560px] overflow-hidden rounded-xl bg-navy [&_iframe]:h-full [&_iframe]:w-full"
      />
      {problem ? (
        <p role="alert" className="mt-1.5 mb-0 text-[0.85rem] font-medium text-bad">
          {t(problem === "notEmbeddable" ? "studio.ytNotEmbeddable" : problem === "offline" ? "common.errOffline" : "studio.ytNotFound")}
        </p>
      ) : null}
    </div>
  );
}
