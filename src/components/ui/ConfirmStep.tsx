"use client";

import { useTranslations } from "next-intl";
import { Button } from "./Button";

/** A dangerous decision asks once more before it is made. */
export function ConfirmStep({
  question,
  yes,
  busy,
  onYes,
  onCancel,
}: {
  question: string;
  yes: string;
  busy: boolean;
  onYes: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations();
  return (
    <div role="alertdialog" aria-label={question} className="mt-2 rounded-xl border border-[#e9c9c9] bg-bad-tint p-3 text-[0.88rem] text-bad">
      <p className="m-0 mb-2 font-semibold">{question}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" size="sm" disabled={busy} onClick={onYes}>
          {busy ? t("common.pleaseWait") : yes}
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}
