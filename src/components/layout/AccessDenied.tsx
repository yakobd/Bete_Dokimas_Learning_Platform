import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

// The prototype's "deny" screen. Shown when a page needs a login or a role
// the person does not have, a course they are not approved for, or a lesson
// that is still locked. Hiding a page is only cosmetic: the database
// refuses the data anyway.
export async function AccessDenied({
  kind,
  homeHref = "/",
  next,
  backHref,
}: {
  kind: "login" | "role" | "access" | "locked";
  homeHref?: string;
  /** Where to return after logging in (a path without /am or /en). */
  next?: string;
  /** For "access" (the course page) and "locked" (the course outline). */
  backHref?: string;
}) {
  const t = await getTranslations();
  const loginHref = next ? { pathname: "/login", query: { next } } : "/login";
  const text = {
    login: ["access.denyLogin", "access.denyLoginD"],
    role: ["access.denyRole", "access.denyRoleD"],
    access: ["access.denyAccess", "access.denyAccessD"],
    locked: ["access.denyLocked", "access.denyLockedD"],
  } as const;
  const [title, body] = text[kind];

  return (
    <div className="mx-auto max-w-[620px] px-[18px] py-[60px] text-center">
      <Icon name={kind === "role" ? "shield" : "lock"} className="mx-auto mb-3 block h-[54px] w-[54px] text-gold-deep" />
      <h2>{t(title)}</h2>
      <p className="text-muted">{t(body)}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2.5">
        {kind === "login" ? (
          <>
            <ButtonLink href={loginHref}>{t("common.login")}</ButtonLink>
            <ButtonLink href="/register" variant="ghost">
              {t("common.register")}
            </ButtonLink>
          </>
        ) : kind === "access" && backHref ? (
          <ButtonLink href={backHref}>{t("course.viewCourse")}</ButtonLink>
        ) : kind === "locked" && backHref ? (
          <ButtonLink href={backHref}>{t("course.outline")}</ButtonLink>
        ) : (
          <ButtonLink href={homeHref}>{t("common.backHome")}</ButtonLink>
        )}
      </div>
    </div>
  );
}
