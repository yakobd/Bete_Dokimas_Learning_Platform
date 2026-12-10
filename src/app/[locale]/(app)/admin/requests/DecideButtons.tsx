"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { decideAccess, type DecideErrorKey } from "@/lib/access/actions";

type Decision = "approved" | "rejected" | "revoked";

function useDecide() {
  const t = useTranslations();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DecideErrorKey | null>(null);

  async function decide(ids: string[], status: Decision) {
    setBusy(true);
    setError(null);
    const result = await decideAccess(ids, status).catch(() => null);
    setBusy(false);
    if (!result) {
      setError("common.errGeneric");
      return;
    }
    if (!result.ok) {
      setError(result.error);
      // Someone else may have decided first: show the current state.
      if (result.error === "access.errChanged") router.refresh();
      return;
    }
    if (status === "approved") {
      const missed = result.emails.failed + result.emails.notConfigured;
      toast(t(missed > 0 ? "toast.toastApprovedNoEmail" : "toast.toastApproved"));
    } else {
      toast(t(status === "rejected" ? "toast.toastRejected" : "toast.toastRevoked"));
    }
    router.refresh();
  }

  return { t, busy, error, decide };
}

function ErrorLine({ error }: { error: DecideErrorKey | null }) {
  const t = useTranslations();
  if (!error) return null;
  return (
    <small role="alert" className="mt-2 block font-medium text-bad">
      {t(error)}
    </small>
  );
}

/** A dangerous decision asks once more before it is made. */
function ConfirmStep({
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

/** Buttons on a pending card: approve both (or approve), approve one partner, reject. */
export function PendingButtons({ requests }: { requests: { id: string; firstName: string }[] }) {
  const { t, busy, error, decide } = useDecide();
  const [asking, setAsking] = useState(false);
  const ids = requests.map((r) => r.id);

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Button variant="gold" size="sm" disabled={busy} onClick={() => decide(ids, "approved")}>
          <Icon name="check" /> {requests.length > 1 ? t("admin.approveBoth") : t("admin.approve")}
        </Button>
        {requests.length > 1
          ? requests.map((r) => (
              <Button key={r.id} variant="ghost" size="sm" disabled={busy} onClick={() => decide([r.id], "approved")}>
                {t("admin.approve")}: {r.firstName}
              </Button>
            ))
          : null}
        {!asking ? (
          <Button variant="danger" size="sm" disabled={busy} onClick={() => setAsking(true)}>
            {t("admin.reject")}
          </Button>
        ) : null}
      </div>
      {asking ? (
        <ConfirmStep
          question={t("admin.confirmReject")}
          yes={t("admin.yesReject")}
          busy={busy}
          onYes={() => decide(ids, "rejected").then(() => setAsking(false))}
          onCancel={() => setAsking(false)}
        />
      ) : null}
      <ErrorLine error={error} />
    </div>
  );
}

/** History row: revoke an approval, or approve again after a rejection or revocation. */
export function HistoryButton({ id, status }: { id: string; status: "approved" | "rejected" | "revoked" }) {
  const { t, busy, error, decide } = useDecide();
  const [asking, setAsking] = useState(false);

  if (status !== "approved") {
    return (
      <div>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => decide([id], "approved")}>
          {t("admin.reapprove")}
        </Button>
        <ErrorLine error={error} />
      </div>
    );
  }

  return (
    <div>
      {!asking ? (
        <Button variant="danger" size="sm" disabled={busy} onClick={() => setAsking(true)}>
          {t("admin.revoke")}
        </Button>
      ) : (
        <ConfirmStep
          question={t("admin.confirmRevoke")}
          yes={t("admin.yesRevoke")}
          busy={busy}
          onYes={() => decide([id], "revoked").then(() => setAsking(false))}
          onCancel={() => setAsking(false)}
        />
      )}
      <ErrorLine error={error} />
    </div>
  );
}
