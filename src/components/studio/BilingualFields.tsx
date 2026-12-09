"use client";

import { useTranslations } from "next-intl";
import { TextAreaField, TextField } from "@/components/ui/TextField";

type Pair = { am: string; en: string };

/**
 * The same field in Amharic and English, side by side from tablet width and
 * stacked on phones. Amharic comes first. Both are required unless `optional`.
 */
export function BilingualFields({
  label,
  name,
  value,
  onChange,
  rows,
  optional = false,
  hint,
  maxLength = 2000,
}: {
  /** Field name without the language, e.g. "Title". */
  label: string;
  name: string;
  value: Pair;
  onChange: (value: Pair) => void;
  /** Number of rows: a text area instead of a single line. */
  rows?: number;
  optional?: boolean;
  hint?: string;
  maxLength?: number;
}) {
  const t = useTranslations();
  const langs = [
    { key: "am" as const, label: t("studio.inAmharic", { field: label }), lang: "am" },
    { key: "en" as const, label: t("studio.inEnglish", { field: label }), lang: "en" },
  ];

  return (
    <div>
      <div className="grid gap-x-4 md:grid-cols-2">
        {langs.map(({ key, label: fieldLabel, lang }) =>
          rows ? (
            <TextAreaField
              key={key}
              label={fieldLabel}
              name={`${name}_${key}`}
              lang={lang}
              rows={rows}
              value={value[key]}
              required={!optional}
              maxLength={maxLength}
              onChange={(event) => onChange({ ...value, [key]: event.target.value })}
            />
          ) : (
            <TextField
              key={key}
              label={fieldLabel}
              name={`${name}_${key}`}
              lang={lang}
              value={value[key]}
              required={!optional}
              maxLength={maxLength}
              onChange={(event) => onChange({ ...value, [key]: event.target.value })}
            />
          ),
        )}
      </div>
      {hint ? <small className="-mt-2 mb-3.5 block text-[0.82rem] text-muted">{hint}</small> : null}
    </div>
  );
}
