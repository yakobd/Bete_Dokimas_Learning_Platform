"use server";

import { authErrorKey, rpcErrorKey, type ErrorMessageKey } from "@/lib/auth/errors";
import { isStaffRole } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/session";
import { isValidEmail, isValidName } from "@/lib/auth/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/serviceRole";

export type AddStaffError = ErrorMessageKey | "auth.errName" | "auth.errEmail" | "super.errNeedsKey";
export type AddStaffResult = { ok: true; invited: boolean } | { ok: false; error: AddStaffError };

/**
 * Gives a staff role to an existing account, or invites a new person by email
 * and then gives the role. The role itself is always set by set_role() as
 * the signed-in super admin, so the database checks the permission and logs
 * the change. The service-role key is used only for the invite email.
 */
export async function addStaff(input: {
  name: string;
  email: string;
  role: string;
  locale: string;
}): Promise<AddStaffResult> {
  const user = await getCurrentUser();
  if (!user || !user.roles.includes("super_admin")) return { ok: false, error: "access.denyRoleD" };

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const locale = input.locale === "en" ? "en" : "am";
  if (!isStaffRole(input.role)) return { ok: false, error: "common.errGeneric" };
  if (!isValidEmail(email)) return { ok: false, error: "auth.errEmail" };

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  let userId = (existing as { id: string } | null)?.id ?? null;
  let invited = false;

  if (!userId) {
    if (!isValidName(name)) return { ok: false, error: "auth.errName" };
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { ok: false, error: "super.errNeedsKey" };
    const admin = createSupabaseServiceRoleClient();
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { full_name: name, locale },
    });
    if (error || !data.user) return { ok: false, error: authErrorKey(error) };
    userId = data.user.id;
    invited = true;
  }

  const { error: roleError } = await supabase.rpc("set_role", { p_user: userId, p_role: input.role, p_grant: true });
  if (roleError) return { ok: false, error: rpcErrorKey(roleError) };
  return { ok: true, invited };
}
