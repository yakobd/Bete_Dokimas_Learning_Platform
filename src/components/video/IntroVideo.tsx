"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

/**
 * A public intro video (decision 23), tap to play: the page shows only the
 * video's YouTube thumbnail and a play button. The YouTube player (about
 * 1 MB of scripts) loads only when someone taps, then starts at once.
 * Only for public intro videos, never lesson videos.
 */
export function IntroVideo({ videoId, title, className = "" }: { videoId: string; title: string; className?: string }) {
  const t = useTranslations("course");
  const [playing, setPlaying] = useState(false);

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden rounded-[18px] border border-gold/35 bg-[#141a28] shadow-[0_14px_40px_rgba(0,0,0,0.3)] ${className}`}
    >
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`}
          title={`${t("introLabel")}: ${title}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`${t("introPlay")}: ${title}`}
          className="group absolute inset-0 cursor-pointer border-0 bg-transparent p-0"
        >
          {/* YouTube's own thumbnail, already sized for the web; no need to pass it through our server. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
          />
          <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 grid h-[68px] w-[68px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gold text-navy shadow-[0_6px_24px_rgba(0,0,0,0.35)] transition-transform group-hover:scale-105"
          >
            <svg viewBox="0 0 24 24" className="ml-1 h-8 w-8" fill="currentColor">
              <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
            </svg>
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-3 left-3.5 rounded-full bg-black/55 px-3 py-1 text-[0.82rem] font-semibold text-white"
          >
            {t("introLabel")}
          </span>
        </button>
      )}
    </div>
  );
}
