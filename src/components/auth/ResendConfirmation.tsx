"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { authErrorKey, type ErrorMessageKey } from "@/lib/auth/errors";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

// "Send the email again" for a sign-up that has not been confirmed yet.
export function ResendConfirmation({ email }: { email: string }) {
  const t = useTranslations();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<ErrorMessageKey | null>(null);

  async function resend() {
    setState("sending");
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const { error: resendError } = await supabase.auth.resend({ type: "signup", email });
    if (resendError) {
      setError(authErrorKey(resendError));
      setState("idle");
      return;
    }
    setState("sent");
  }

  if (state === "sent") {
    return <p className="mb-0 text-[0.9rem] font-medium text-ok">{t("auth.resent")}</p>;
  }

  return (
    <div>
      {error ? <p className="mb-2 text-[0.9rem] text-bad">{t(error)}</p> : null}
      <Button variant="ghost" size="sm" onClick={resend} disabled={state === "sending"}>
        {state === "sending" ? t("common.pleaseWait") : t("auth.resend")}
      </Button>
    </div>
  );
}
