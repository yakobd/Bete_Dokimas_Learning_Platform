// Turns Supabase errors into message keys, so people see a clear sentence in
// their language instead of a technical English message.

export type ErrorMessageKey =
  | "auth.loginErr"
  | "auth.notConfirmed"
  | "auth.errWeakPassword"
  | "auth.errSamePassword"
  | "common.errRateLimit"
  | "common.errOffline"
  | "common.errGeneric"
  | "couple.errInvalid"
  | "couple.errOwn"
  | "couple.errLinked"
  | "couple.errFull"
  | "super.selfRole"
  | "super.errNotFound"
  | "access.denyRoleD";

type ErrorLike = { code?: unknown; status?: unknown; name?: unknown; message?: unknown } | null | undefined;

/** Errors from supabase.auth.* calls. */
export function authErrorKey(error: ErrorLike): ErrorMessageKey {
  const code = typeof error?.code === "string" ? error.code : "";
  const status = typeof error?.status === "number" ? error.status : undefined;
  const name = typeof error?.name === "string" ? error.name : "";

  if (code === "invalid_credentials") return "auth.loginErr";
  if (code === "email_not_confirmed") return "auth.notConfirmed";
  if (code === "weak_password") return "auth.errWeakPassword";
  if (code === "same_password") return "auth.errSamePassword";
  if (code.startsWith("over_") || status === 429) return "common.errRateLimit";
  if (name === "AuthRetryableFetchError" || status === 0) return "common.errOffline";
  return "common.errGeneric";
}

/**
 * Errors raised by our database functions (join_couple, create_invite_code,
 * set_role). They raise short codes such as "invalid_code".
 */
export function rpcErrorKey(error: ErrorLike): ErrorMessageKey {
  const message = typeof error?.message === "string" ? error.message : "";
  switch (message) {
    case "invalid_code":
      return "couple.errInvalid";
    case "own_code":
      return "couple.errOwn";
    case "already_linked":
      return "couple.errLinked";
    case "couple_full":
      return "couple.errFull";
    case "cannot_change_own_role":
      return "super.selfRole";
    case "user_not_found":
      return "super.errNotFound";
    case "forbidden":
      return "access.denyRoleD";
    default:
      return "common.errGeneric";
  }
}
