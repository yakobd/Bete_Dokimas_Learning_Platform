/** Decorative navy-and-gold band (kaba border) used between sections. */
export function KabaBand({ className = "" }: { className?: string }) {
  return <div className={`kaba-band ${className}`} aria-hidden="true" />;
}
