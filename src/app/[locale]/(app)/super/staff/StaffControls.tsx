"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { FormAlert } from "@/components/ui/FormAlert";
import { TextField, fieldClasses } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { rpcErrorKey, type ErrorMessageKey } from "@/lib/auth/errors";
import { STAFF_ROLES, type StaffRole } from "@/lib/auth/roles";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { addStaff, type AddStaffError } from "./actions";

/** One checkbox per role. Each change calls set_role(), which the database checks and logs. */
export function RoleToggles({ userId, roles }: { userId: string; roles: StaffRole[] }) {
  const t = useTranslations();
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState<StaffRole | null>(null);
  const [error, setError] = useState<ErrorMessageKey | null>(null);

  async function toggle(role: StaffRole, grant: boolean) {
    setPending(role);
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const { error: rpcError } = await supabase.rpc("set_role", { p_user: userId, p_role: role, p_grant: grant });
    setPending(null);
    if (rpcError) {
      setError(rpcErrorKey(rpcError));
      return;
    }
    toast(t("toast.toastRole"));
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap gap-x-3.5 gap-y-1.5">
        {STAFF_ROLES.map((role) => (
          <label key={role} className="flex items-center gap-1.5 text-[0.85rem] font-medium whitespace-nowrap">
            <input
              type="checkbox"
              checked={roles.includes(role)}
              disabled={pending !== null}
              onChange={(event) => toggle(role, event.target.checked)}
              className="h-4 w-4 accent-navy"
            />
            {t(`roles.${role}`)}
          </label>
        ))}
      </div>
      {error ? <p className="mb-0 mt-1 text-[0.8rem] text-bad">{t(error)}</p> : null}
    </div>
  );
}

export function AddStaffForm() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState<AddStaffError | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError(null);
    startTransition(async () => {
      const result = await addStaff({
        name: String(data.get("name") ?? ""),
        email: String(data.get("email") ?? ""),
        role: String(data.get("role") ?? ""),
        locale,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      form.reset();
      toast(t(result.invited ? "toast.toastStaffAdded" : "super.staffAddedExisting"));
      router.refresh();
    });
  }

  return (
    <form noValidate onSubmit={onSubmit}>
      {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}
      <div className="grid gap-x-3 sm:grid-cols-2">
        <TextField label={t("common.fullName")} name="name" autoComplete="off" maxLength={120} />
        <TextField label={t("common.email")} name="email" type="email" autoComplete="off" required placeholder="name@example.com" />
      </div>
      <label className="mb-3.5 block text-[0.88rem] font-semibold text-navy">
        {t("common.role")}
        <select name="role" defaultValue="teacher" className={fieldClasses}>
          {STAFF_ROLES.map((role) => (
            <option key={role} value={role}>
              {t(`roles.${role}`)}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" size="sm" variant="gold" disabled={isPending}>
        {isPending ? t("common.pleaseWait") : t("common.add")}
      </Button>
    </form>
  );
}
