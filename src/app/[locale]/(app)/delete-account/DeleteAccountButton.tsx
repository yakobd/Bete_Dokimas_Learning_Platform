"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { ConfirmStep } from "@/components/ui/ConfirmStep";
import { useToast } from "@/components/ui/Toast";
import { deleteMyAccount, type DeleteAccountResult } from "@/lib/account/actions";

/** The delete button, with one more confirmation before anything happens. */
export function DeleteAccountButton() {
  const t = useTranslations();
  const router = useRouter();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Extract<DeleteAccountResult, { ok: false }>["error"] | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    const result = await deleteMyAccount().catch(() => null);
    if (!result || !result.ok) {
      setBusy(false);
      setError(result ? result.error : "common.errGeneric");
      return;
    }
    toast(t("account.deleted"));
    router.replace("/");
    router.refresh();
  }

  return (
    <div>
      {asking ? (
        <ConfirmStep
          question={t("account.confirmDelete")}
          yes={t("account.yesDelete")}
          busy={busy}
          onYes={remove}
          onCancel={() => setAsking(false)}
        />
      ) : (
        <Button variant="danger" onClick={() => setAsking(true)}>
          {t("account.deleteButton")}
        </Button>
      )}
      {error ? (
        <p role="alert" className="mt-2 mb-0 text-[0.88rem] font-medium text-bad">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}
