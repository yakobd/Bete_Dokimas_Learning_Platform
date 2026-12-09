"use client";

import { useTranslations } from "next-intl";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormAlert } from "@/components/ui/FormAlert";
import { Icon } from "@/components/ui/Icon";
import { TextField } from "@/components/ui/TextField";
import { authErrorKey, type ErrorMessageKey } from "@/lib/auth/errors";
import { homePath, isStaffRole } from "@/lib/auth/roles";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type LinkType = "email" | "recovery" | "invite";

type Step = "prompt" | "working" | "confirmed" | "password" | "saving" | "invalid";

// Handles the three email links: confirm sign-up, reset password and staff
// invite. The one-time code is used in consumeLink(), which runs only from the
// button's onClick, so an email scanner that opens the page uses nothing.
export function ConfirmFlow({
  locale,
  type,
  tokenHash,
}: {
  locale: "am" | "en";
  type: LinkType;
  tokenHash: string | null;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [step, setStep] = useState<Step>(tokenHash ? "prompt" : "invalid");
  const [error, setError] = useState<ErrorMessageKey | "auth.errPassword" | "auth.errMismatch" | null>(null);

  // /auth and /am|en have different root layouts, so this is a full page
  // load and the server sees the new session cookie straight away.
  async function goHome() {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    let path: string = "/me";
    if (user) {
      const { data: rows } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
      path = homePath(((rows ?? []) as { role: unknown }[]).map((r) => r.role).filter(isStaffRole));
    }
    router.replace(`/${locale}${path}`);
  }

  async function consumeLink() {
    if (!tokenHash) return;
    setStep("working");
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const { error: verifyError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (verifyError) {
      setStep("invalid");
      return;
    }
    setStep(type === "email" ? "confirmed" : "password");
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    const repeat = String(data.get("repeat") ?? "");
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError("auth.errPassword");
      return;
    }
    if (password !== repeat) {
      setError("auth.errMismatch");
      return;
    }
    setStep("saving");
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(authErrorKey(updateError));
      setStep("password");
      return;
    }
    await goHome();
  }

  const titles = {
    email: ["auth.confirmTitle", "auth.confirmD", "auth.confirmBtn"],
    recovery: ["auth.recoveryTitle", "auth.recoveryD", "auth.continueBtn"],
    invite: ["auth.inviteTitle", "auth.inviteD", "auth.continueBtn"],
  } as const;
  const [titleKey, textKey, buttonKey] = titles[type];

  // Links back into the site keep the language of the email button pressed.
  const retryHref = type === "recovery" ? `/${locale}/forgot-password` : `/${locale}/login`;
  const retryLabel = type === "recovery" ? t("auth.forgotBtn") : type === "email" ? t("auth.newConfirmLink") : t("common.login");

  return (
    <section className="px-[18px] py-10 md:py-14">
      <div className="mx-auto max-w-[520px]">
        <Card className="p-6 shadow-card md:p-7">
          {step === "prompt" || step === "working" ? (
            <>
              <h1 className="mb-1.5 text-[1.6rem]">{t(titleKey)}</h1>
              <p className="mb-5 text-muted">{t(textKey)}</p>
              <Button block variant="gold" onClick={consumeLink} disabled={step === "working"}>
                {step === "working" ? t("common.pleaseWait") : t(buttonKey)}
              </Button>
            </>
          ) : null}

          {step === "confirmed" ? (
            <div className="text-center">
              <Icon name="check" className="mx-auto mb-2 block h-12 w-12 text-ok" />
              <h1 className="mb-1.5 text-[1.6rem]">{t("auth.confirmedTitle")}</h1>
              <p className="mb-5 text-muted">{t("auth.confirmedD")}</p>
              <Button block onClick={goHome}>
                {t("auth.goToMyPage")}
              </Button>
            </div>
          ) : null}

          {step === "password" || step === "saving" ? (
            <form noValidate onSubmit={savePassword}>
              <h1 className="mb-4 text-[1.6rem]">{t("auth.recoveryTitle")}</h1>
              {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
              <TextField
                label={t("auth.newPassword")}
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
                hint={t("auth.passwordHint")}
              />
              <TextField
                label={t("auth.repeatPassword")}
                name="repeat"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
              />
              <Button type="submit" block disabled={step === "saving"}>
                {step === "saving" ? t("common.pleaseWait") : t("auth.savePassword")}
              </Button>
            </form>
          ) : null}

          {step === "invalid" ? (
            <div className="text-center">
              <Icon name="cross" className="mx-auto mb-2 block h-12 w-12 text-bad" />
              <h1 className="mb-1.5 text-[1.5rem]">{t("auth.linkInvalidTitle")}</h1>
              <p className="mb-5 text-muted">{t("auth.linkInvalidD")}</p>
              <NextLink href={retryHref} className={buttonClasses({ block: true })}>
                {retryLabel}
              </NextLink>
            </div>
          ) : null}
        </Card>
      </div>
    </section>
  );
}
