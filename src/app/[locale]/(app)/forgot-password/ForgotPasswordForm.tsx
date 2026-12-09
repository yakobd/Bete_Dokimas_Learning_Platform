"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { FormAlert } from "@/components/ui/FormAlert";
import { TextField } from "@/components/ui/TextField";
import { authErrorKey, type ErrorMessageKey } from "@/lib/auth/errors";
import { isValidEmail } from "@/lib/auth/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

// Sends the password-reset email. The email's link goes to /auth/confirm,
// which uses the one-time code only when the person presses its button.
export function ForgotPasswordForm() {
  const t = useTranslations();
  const [error, setError] = useState<ErrorMessageKey | "auth.errEmail" | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim().toLowerCase();
    if (!isValidEmail(email)) {
      setError("auth.errEmail");
      return;
    }
    setSubmitting(true);
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email);
    setSubmitting(false);
    if (resetError) {
      setError(authErrorKey(resetError));
      return;
    }
    // Same message whether or not the account exists.
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div>
        <FormAlert tone="success">{t("auth.forgotSent", { email: sentTo })}</FormAlert>
        <p className="mb-0 text-[0.9rem] text-muted">{t("auth.checkSpam")}</p>
        <p className="mb-0 mt-4 text-center text-[0.9rem]">
          <Link href="/login">{t("auth.backToLogin")}</Link>
        </p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit}>
      {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
      <TextField
        label={t("common.email")}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        placeholder="name@example.com"
      />
      <Button type="submit" block disabled={submitting}>
        {submitting ? t("common.pleaseWait") : t("auth.forgotBtn")}
      </Button>
      <p className="mb-0 mt-3.5 text-center text-[0.9rem]">
        <Link href="/login">{t("auth.backToLogin")}</Link>
      </p>
    </form>
  );
}
