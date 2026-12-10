"use client";

// Loads the YouTube IFrame Player API once per page, for the studio's video
// check and the lesson player. Only the parts we use are typed.

export type YTPlayer = {
  getDuration(): number;
  getCurrentTime(): number;
  getPlayerState(): number;
  getPlaybackRate(): number;
  setPlaybackRate(rate: number): void;
  destroy(): void;
};

export type YTEvent = { target: YTPlayer; data?: number };

export type YTNamespace = {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (event: YTEvent) => void;
        onError?: (event: YTEvent) => void;
        onStateChange?: (event: YTEvent) => void;
        onPlaybackRateChange?: (event: YTEvent) => void;
      };
    },
  ) => YTPlayer;
};

/** Player states from the API. */
export const YT_STATE = { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3 } as const;

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

export function loadYouTubeApi(): Promise<YTNamespace> {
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

/** Errors 101 and 150: the owner does not allow embedding. Others: private or deleted. */
export function youTubeProblem(code: number | undefined): "notEmbeddable" | "notFound" {
  return code === 101 || code === 150 ? "notEmbeddable" : "notFound";
}
