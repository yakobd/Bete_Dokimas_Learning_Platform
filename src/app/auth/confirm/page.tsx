import { getLocale } from "next-intl/server";
import { ConfirmFlow, type LinkType } from "./ConfirmFlow";

// Where every auth email links to:
//   /auth/confirm?token_hash=...&type=email|recovery|invite&lang=am|en
//
// Rendering this page uses nothing up. Email security scanners open links
// before people do, so the one-time code is used only when the person
// presses the button (in ConfirmFlow), never on page load.
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, locale] = await Promise.all([searchParams, getLocale()]);
  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : null);

  const rawType = one("type");
  const type: LinkType | null =
    rawType === "email" || rawType === "signup"
      ? "email"
      : rawType === "recovery" || rawType === "invite"
        ? rawType
        : null;
  const tokenHash = one("token_hash");
  // Supabase adds error_code when a link was already invalid before it got here.
  const alreadyInvalid = Boolean(one("error_code") || one("error"));

  return (
    <ConfirmFlow
      locale={locale === "en" ? "en" : "am"}
      type={type ?? "email"}
      tokenHash={!alreadyInvalid && type && tokenHash ? tokenHash : null}
    />
  );
}
