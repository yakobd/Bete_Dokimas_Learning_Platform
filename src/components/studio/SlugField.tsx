"use client";

import { useTranslations } from "next-intl";
import { TextField } from "@/components/ui/TextField";
import { isValidSlug, SLUG_MAX_LENGTH } from "@/lib/content/validation";

/** The web address part ("pre-marriage"). Filled from the English title until edited. */
export function SlugField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useTranslations();
  const invalid = value.length > 0 && !isValidSlug(value);

  return (
    <TextField
      id="slug"
      label={t("studio.slug")}
      name="slug"
      lang="en"
      dir="ltr"
      value={value}
      required
      maxLength={SLUG_MAX_LENGTH}
      pattern="[a-z0-9]+(-[a-z0-9]+)*"
      autoComplete="off"
      spellCheck={false}
      hint={t("studio.slugHint")}
      error={invalid ? t("studio.errSlug") : undefined}
      onChange={(event) => onChange(event.target.value.toLowerCase())}
    />
  );
}
