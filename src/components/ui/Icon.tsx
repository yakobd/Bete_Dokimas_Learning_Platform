// Icon set ported from the approved prototype (24x24, 1.8 stroke).
// Generated once from docs/prototype; edit here from now on.

import type { SVGProps } from "react";

const PATHS = {
  "check": (
    <><path d="M5 12.5l4.5 4.5L19 7.5"/></>
  ),
  "circle": (
    <><circle cx="12" cy="12" r="8"/></>
  ),
  "lock": (
    <><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></>
  ),
  "play": (
    <><path d="M8 5.5v13l10.5-6.5z"/></>
  ),
  "playfill": (
    <><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></>
  ),
  "pause": (
    <><path d="M8.5 5v14M15.5 5v14" strokeWidth="3.2"/></>
  ),
  "book": (
    <><path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M4 20.5A2.5 2.5 0 016.5 18H20v3H6.5"/></>
  ),
  "chat": (
    <><path d="M4 5h16v11H9l-5 4z"/></>
  ),
  "chart": (
    <><path d="M5 20V11M11 20V5M17 20v-6M3 20h18"/></>
  ),
  "clock": (
    <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>
  ),
  "layers": (
    <><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></>
  ),
  "globe": (
    <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/></>
  ),
  "file": (
    <><path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/></>
  ),
  "upload": (
    <><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></>
  ),
  "spark": (
    <><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/><circle cx="12" cy="12" r="2"/></>
  ),
  "cross": (
    <><path d="M12 3v18M6.5 8.5h11"/><circle cx="12" cy="3" r="1"/><circle cx="6" cy="8.5" r="1"/><circle cx="18" cy="8.5" r="1"/></>
  ),
  "users": (
    <><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><circle cx="17" cy="9" r="2.8"/><path d="M15.5 14.2A5 5 0 0121.5 19"/></>
  ),
  "inbox": (
    <><path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/></>
  ),
  "shield": (
    <><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></>
  ),
  "crown": (
    <><path d="M4 17l-1-9 5 4 4-7 4 7 5-4-1 9z"/><path d="M4 20h16"/></>
  ),
  "rings": (
    <><circle cx="9" cy="14" r="5"/><circle cx="15" cy="14" r="5"/><path d="M10 6l2-3 2 3"/></>
  ),
  "home": (
    <><path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/></>
  ),
  "phone": (
    <><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/></>
  ),
  "mail": (
    <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></>
  ),
  "hour": (
    <><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9"/></>
  ),
  "edit": (
    <><path d="M4 20h4L19 9l-4-4L4 16z"/></>
  ),
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "", ...props }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`inline-block h-[1.15em] w-[1.15em] flex-none align-[-0.2em] ${className}`}
      {...props}
    >
      {PATHS[name]}
    </svg>
  );
}
