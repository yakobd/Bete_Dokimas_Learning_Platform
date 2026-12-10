// Progress ring and bar from the prototype (gold on a light track).

export function ProgressRing({ percent, size = 64, label }: { percent: number; size?: number; label?: string }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ?? `${p}%`} className="flex-none">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="#eee6d8" strokeWidth="6" fill="none" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke="#C3B59B"
        strokeWidth="6"
        fill="none"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - p / 100)}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x="50%"
        y="52%"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={size / 4.6}
        fontWeight="700"
        fill="#20283B"
        fontFamily="var(--font-poppins), sans-serif"
      >
        {p}%
      </text>
    </svg>
  );
}

export function ProgressBar({ percent, className = "" }: { percent: number; className?: string }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div
      role="progressbar"
      aria-valuenow={p}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`h-2 w-full overflow-hidden rounded-full bg-[#eee6d8] ${className}`}
    >
      <div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${p}%` }} />
    </div>
  );
}
