"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { FormAlert } from "@/components/ui/FormAlert";
import { TextField } from "@/components/ui/TextField";
import { ResendConfirmation } from "@/components/auth/ResendConfirmation";
import { authErrorKey, type ErrorMessageKey } from "@/lib/auth/errors";
import { homePath, isStaffRole } from "@/lib/auth/roles";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function LoginForm({ next }: { next: string | null }) {
  const t = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<ErrorMessageKey | null>(null);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");
    if (!email || !password) {
      setError("auth.loginErr");
      return;
    }

    setSubmitting(true);
    setError(null);
    setUnconfirmedEmail(null);
    const supabase = createSupabaseBrowserClient();
    const { data: signIn, error: signInError } = await supabase.auth.signInWithPassword({ email, password });

    if (signInError || !signIn.user) {
      const key = authErrorKey(signInError);
      setError(key);
      if (key === "auth.notConfirmed") setUnconfirmedEmail(email);
      setSubmitting(false);
      return;
    }

    // Where to go next depends on the roles stored in the database.
    const { data: rows } = await supabase.from("user_roles").select("role").eq("user_id", signIn.user.id);
    const roles = ((rows ?? []) as { role: unknown }[]).map((r) => r.role).filter(isStaffRole);
    router.replace(next ?? homePath(roles));
    router.refresh();
  }

  return (
    <form noValidate onSubmit={onSubmit}>
      {error ? (
        <FormAlert tone="error">
          {t(error)}
          {unconfirmedEmail ? (
            <div className="mt-2.5">
              <ResendConfirmation email={unconfirmedEmail} />
            </div>
          ) : null}
        </FormAlert>
      ) : null}
      <TextField
        label={t("common.email")}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        placeholder="name@example.com"
      />
      <TextField label={t("common.password")} name="password" type="password" autoComplete="current-password" required />
      <Button type="submit" block disabled={submitting}>
        {submitting ? t("common.pleaseWait") : t("auth.loginTitle")}
      </Button>
      <p className="mb-0 mt-3.5 text-center text-[0.9rem]">
        <Link href="/forgot-password">{t("auth.forgot")}</Link>
        <span className="mx-1.5 text-muted">·</span>
        {t("auth.noAccount")} <Link href="/register">{t("common.register")}</Link>
      </p>
    </form>
  );
}
