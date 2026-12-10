import type { DisplayRole } from "@/lib/auth/roles";

// Initials on a role colour, as in the prototype. Amharic names use the first
// letter of the first name; Latin names use the first letters of two names.
const ROLE_COLORS: Record<DisplayRole, string> = {
  student: "#b0788a",
  teacher: "#5b6f9e",
  admin: "#8a7a52",
  super_admin: "#20283B",
};

const TITLES = /^(መምህር|ቀሲስ|ዲያቆን|Memhir|Kesis|Deacon)\s+/;

export function initials(name: string): string {
  // Bracketed parts ("(Sample)") and punctuation are not part of the name.
  const parts = name
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^\p{L}\p{M}\s]/gu, " ")
    .trim()
    .replace(TITLES, "")
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  const first = Array.from(parts[0])[0] ?? "?";
  if (/[ሀ-፿]/.test(first)) return first;
  const second = parts[1] ? (Array.from(parts[1])[0] ?? "") : "";
  return (first + second).toUpperCase();
}

const SIZES = {
  sm: "h-7 w-7 text-[0.78rem]",
  md: "h-9 w-9 text-[0.9rem]",
  lg: "h-16 w-16 text-[1.4rem]",
};

export function Avatar({
  name,
  role = "student",
  size = "md",
  className = "",
}: {
  name: string;
  role?: DisplayRole;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-grid flex-none place-items-center rounded-full font-bold text-white ${SIZES[size]} ${className}`}
      style={{ background: ROLE_COLORS[role] }}
    >
      {initials(name)}
    </span>
  );
}
