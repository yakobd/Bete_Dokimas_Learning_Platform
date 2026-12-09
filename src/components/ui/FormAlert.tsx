import type { ReactNode } from "react";

// A message above or below a form. role="alert" makes screen readers read
// errors as soon as they appear; success messages use the polite "status".
export function FormAlert({ tone, children }: { tone: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-[#e9c9c9] bg-bad-tint text-bad",
    success: "border-[#bfe0cf] bg-ok-tint text-ok",
    info: "border-line bg-gold-tint text-navy",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`mb-3.5 rounded-xl border px-3.5 py-2.5 text-[0.9rem] ${styles}`}>
      {children}
    </div>
  );
}
