import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

// The prototype's "deny" screen. Shown when a page needs a login or a role
// the person does not have. Hiding a page is only cosmetic: the database
// refuses the data anyway.
export async function AccessDenied({
  kind,
  homeHref = "/",
  next,
}: {
  kind: "login" | "role";
  homeHref?: string;
  /** Where to return after logging in (a path without /am or /en). */
  next?: string;
}) {
  const t = await getTranslations();
  const loginHref = next ? { pathname: "/login", query: { next } } : "/login";

  return (
    <div className="mx-auto max-w-[620px] px-[18px] py-[60px] text-center">
      <Icon name={kind === "login" ? "lock" : "shield"} className="mx-auto mb-3 block h-[54px] w-[54px] text-gold-deep" />
      <h2>{t(kind === "login" ? "access.denyLogin" : "access.denyRole")}</h2>
      <p className="text-muted">{t(kind === "login" ? "access.denyLoginD" : "access.denyRoleD")}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2.5">
        {kind === "login" ? (
          <>
            <ButtonLink href={loginHref}>{t("common.login")}</ButtonLink>
            <ButtonLink href="/register" variant="ghost">
              {t("common.register")}
            </ButtonLink>
          </>
        ) : (
          <ButtonLink href={homeHref}>{t("common.backHome")}</ButtonLink>
        )}
      </div>
    </div>
  );
}
