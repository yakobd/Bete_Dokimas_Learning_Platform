// Form checks shared by the register, reset and staff forms. They give quick
// feedback only; Supabase and the database check everything again.

export const MIN_PASSWORD_LENGTH = 8;

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Digits with optional +, spaces, dashes and brackets; 7 to 15 digits. */
export function isValidPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\+?[0-9\s\-()]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "").length;
  return digits >= 7 && digits <= 15;
}

export function isValidName(value: string): boolean {
  const length = value.trim().length;
  return length >= 2 && length <= 120;
}

/**
 * Same rule as normalize_invite_code() in the database: any case, spaces or
 * dashes, 8 letters and digits. Returns "ABCD-EFGH" or null.
 */
export function normalizeInviteCode(value: string): string | null {
  const compact = value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (compact.length !== 8) return null;
  return `${compact.slice(0, 4)}-${compact.slice(4)}`;
}
