import type { ReactNode } from "react";

export type BadgeTone = "ok" | "warn" | "bad" | "mute" | "gold";

const tones: Record<BadgeTone, string> = {
  ok: "bg-ok-tint text-ok",
  warn: "bg-warn-tint text-warn",
  bad: "bg-bad-tint text-bad",
  mute: "bg-[#efece6] text-muted",
  gold: "bg-gold-tint text-[#776641]",
};

export function Badge({
  tone = "mute",
  children,
  className = "",
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.76rem] font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
