/** Gold floral vine ornament with a small cross, from the prototype. */
export function Vine({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 24"
      aria-hidden="true"
      className={`mx-auto mt-1.5 block h-[22px] w-[200px] ${className}`}
    >
      <g fill="none" stroke="#C3B59B" strokeWidth="1.4" strokeLinecap="round">
        <path d="M10 12c25-10 45 10 70 0s35-8 30 0" />
        <path d="M230 12c-25-10-45 10-70 0s-35-8-30 0" />
        <path d="M120 3v18M113 9h14" />
      </g>
      <g fill="#C3B59B">
        <ellipse cx="45" cy="8" rx="5" ry="2.2" transform="rotate(-25 45 8)" />
        <ellipse cx="62" cy="15.5" rx="5" ry="2.2" transform="rotate(20 62 15.5)" />
        <ellipse cx="195" cy="8" rx="5" ry="2.2" transform="rotate(25 195 8)" />
        <ellipse cx="178" cy="15.5" rx="5" ry="2.2" transform="rotate(-20 178 15.5)" />
      </g>
    </svg>
  );
}
