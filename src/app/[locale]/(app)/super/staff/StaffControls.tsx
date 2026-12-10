"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { ConfirmStep } from "@/components/ui/ConfirmStep";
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

/**
 * Which courses a teacher teaches. Only a super admin can change this (the
 * database checks), and only for accounts with the teacher role.
 */
export function TeachesToggles({
  userId,
  courses,
  teaching,
}: {
  userId: string;
  courses: { id: string; title: string }[];
  teaching: string[];
}) {
  const t = useTranslations();
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function toggle(courseId: string, assign: boolean) {
    setPending(courseId);
    setFailed(false);
    const supabase = createSupabaseBrowserClient();
    const { error: writeError } = assign
      ? await supabase.from("course_teachers").insert({ course_id: courseId, user_id: userId })
      : await supabase.from("course_teachers").delete().eq("course_id", courseId).eq("user_id", userId);
    setPending(null);
    if (writeError) {
      setFailed(true);
      return;
    }
    toast(t("studio.toastSaved"));
    router.refresh();
  }

  if (courses.length === 0) return <span className="text-muted">–</span>;
  return (
    <div>
      <div className="flex flex-col gap-1">
        {courses.map((course) => (
          <label key={course.id} className="flex items-start gap-1.5 text-[0.85rem]">
            <input
              type="checkbox"
              checked={teaching.includes(course.id)}
              disabled={pending !== null}
              onChange={(event) => toggle(course.id, event.target.checked)}
              className="mt-0.5 h-4 w-4 flex-none accent-navy"
            />
            <span className="break-words">{course.title}</span>
          </label>
        ))}
      </div>
      {failed ? <p className="mb-0 mt-1 text-[0.8rem] text-bad">{t("common.errGeneric")}</p> : null}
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

/**
 * Removes every staff role and course assignment in one step, after a
 * confirmation. deactivate_staff() checks that the caller is the super admin
 * and not acting on themselves, and logs it. The account itself stays.
 */
export function DeactivateButton({ userId, name }: { userId: string; name: string }) {
  const t = useTranslations();
  const router = useRouter();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorMessageKey | null>(null);

  async function deactivate() {
    setBusy(true);
    setError(null);
    const { error: rpcError } = await createSupabaseBrowserClient().rpc("deactivate_staff", { p_user: userId });
    setBusy(false);
    if (rpcError) {
      setError(rpcErrorKey(rpcError));
      return;
    }
    setAsking(false);
    toast(t("toast.toastDeactivated"));
    router.refresh();
  }

  return (
    <div className="mt-2">
      {asking ? (
        <ConfirmStep
          question={t("super.confirmDeactivate", { name })}
          yes={t("super.yesDeactivate")}
          busy={busy}
          onYes={deactivate}
          onCancel={() => setAsking(false)}
        />
      ) : (
        <Button variant="danger" size="sm" onClick={() => setAsking(true)}>
          {t("super.deactivate")}
        </Button>
      )}
      {error ? <p className="mb-0 mt-1 text-[0.8rem] text-bad">{t(error)}</p> : null}
    </div>
  );
}
