"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { FormAlert } from "@/components/ui/FormAlert";
import { TextField, fieldClasses } from "@/components/ui/TextField";
import { ResendConfirmation } from "@/components/auth/ResendConfirmation";
import type { PublishedCourse } from "@/lib/access/access";
import { authErrorKey, type ErrorMessageKey } from "@/lib/auth/errors";
import { localized } from "@/lib/content/text";
import {
  MIN_PASSWORD_LENGTH,
  isValidEmail,
  isValidName,
  isValidPhone,
  normalizeInviteCode,
} from "@/lib/auth/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Field = "name" | "email" | "phone" | "password" | "code";
type FieldError = "auth.errName" | "auth.errEmail" | "auth.errPhone" | "auth.errPassword" | "auth.errCode";

// Each partner creates their own account. The name, phone, language and
// optional partner code and course go to Supabase as sign-up details; the
// database creates the profile and, once the email is confirmed, links the
// couple and turns the course into a pending request. Nothing here decides a
// role or grants access.
export function RegisterForm({
  initialCode,
  courses,
  initialCourse,
}: {
  initialCode: string;
  courses: PublishedCourse[];
  initialCourse: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [errors, setErrors] = useState<Partial<Record<Field, FieldError>>>({});
  const [formError, setFormError] = useState<ErrorMessageKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const phone = String(data.get("phone") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const rawCode = String(data.get("code") ?? "").trim();
    const code = rawCode ? normalizeInviteCode(rawCode) : "";
    const courseId = String(data.get("course") ?? "");
    const courseRequest = courses.some((course) => course.id === courseId) ? courseId : null;

    const next: Partial<Record<Field, FieldError>> = {};
    if (!isValidName(name)) next.name = "auth.errName";
    if (!isValidEmail(email)) next.email = "auth.errEmail";
    if (!isValidPhone(phone)) next.phone = "auth.errPhone";
    if (password.length < MIN_PASSWORD_LENGTH) next.password = "auth.errPassword";
    if (code === null) next.code = "auth.errCode";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name, phone, locale, partner_code: code || null, course_request: courseRequest },
      },
    });
    setSubmitting(false);

    if (error) {
      setFormError(authErrorKey(error));
      return;
    }
    // Supabase answers the same way whether or not the email was already
    // registered, so this page never reveals who has an account.
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div>
        <FormAlert tone="success">
          <b className="block">{t("auth.checkTitle")}</b>
          {t("auth.checkBody", { email: sentTo })}
        </FormAlert>
        <p className="text-[0.9rem] text-muted">{t("auth.checkSpam")}</p>
        <ResendConfirmation email={sentTo} />
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit}>
      {formError ? <FormAlert tone="error">{t(formError)}</FormAlert> : null}
      <TextField
        label={t("common.fullName")}
        name="name"
        autoComplete="name"
        required
        maxLength={120}
        placeholder={t("auth.phName")}
        error={errors.name ? t(errors.name) : undefined}
      />
      <div className="grid gap-x-3 sm:grid-cols-2">
        <TextField
          label={t("common.email")}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder="name@example.com"
          error={errors.email ? t(errors.email) : undefined}
        />
        <TextField
          label={t("common.phone")}
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          required
          maxLength={32}
          placeholder="+251 9__ ___ ___"
          error={errors.phone ? t(errors.phone) : undefined}
        />
      </div>
      <TextField
        label={t("common.password")}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD_LENGTH}
        hint={t("auth.passwordHint")}
        error={errors.password ? t(errors.password) : undefined}
      />
      {courses.length > 0 ? (
        <label className="mb-3.5 block text-[0.88rem] font-semibold text-navy">
          {t("auth.courseReq")}
          <select name="course" defaultValue={initialCourse} className={fieldClasses}>
            <option value="">{t("auth.chooseLater")}</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {localized(locale, course.title_am, course.title_en)}
                {course.instructor ? ` · ${localized(locale, course.instructor.name_am, course.instructor.name_en)}` : ""}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <TextField
        label={t("auth.partnerCode")}
        name="code"
        defaultValue={initialCode}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={12}
        placeholder="ABCD-EFGH"
        className="uppercase tracking-[0.08em]"
        hint={t("auth.partnerCodeHint")}
        error={errors.code ? t(errors.code) : undefined}
      />
      <p className="mt-0 mb-3 text-[0.84rem] text-muted">
        {t.rich("legal.agree", {
          terms: (chunks) => (
            <Link href="/terms" target="_blank">
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link href="/privacy" target="_blank">
              {chunks}
            </Link>
          ),
        })}
      </p>
      <Button type="submit" variant="gold" block disabled={submitting}>
        {submitting ? t("common.pleaseWait") : t("auth.regBtn")}
      </Button>
      <p className="mb-0 mt-3.5 text-center text-[0.9rem]">
        {t("auth.haveAccount")} <Link href="/login">{t("common.login")}</Link>
      </p>
    </form>
  );
}
