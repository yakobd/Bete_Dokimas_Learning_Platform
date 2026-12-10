import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/Logo";
import { KabaBand } from "@/components/brand/KabaBand";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink, buttonClasses } from "@/components/ui/Button";
import { countPendingRequests } from "@/lib/access/queue";
import { getCurrentUser } from "@/lib/auth/session";
import { homePath, isAdminRole, primaryRole } from "@/lib/auth/roles";
import { signOut } from "@/lib/auth/actions";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MainNav, type NavItem } from "./MainNav";

// Brand, role navigation, language switch and the signed-in person (or the
// login and register buttons), as in the prototype's header.
export async function SiteHeader() {
  const [t, locale, user] = await Promise.all([getTranslations(), getLocale(), getCurrentUser()]);

  const items: NavItem[] = [];
  if (user) {
    if (isAdminRole(user.roles)) {
      items.push(
        { href: "/admin", label: "nav.overview" },
        { href: "/admin/requests", label: "nav.requests", count: await countPendingRequests() },
        { href: "/admin/students", label: "nav.students" },
        { href: "/admin/content", label: "nav.content" },
      );
    }
    if (user.roles.includes("teacher")) items.push({ href: "/teacher", label: "nav.teacherHome" });
    if (user.roles.includes("super_admin")) {
      items.push({ href: "/super/staff", label: "nav.staff" }, { href: "/super/audit", label: "nav.audit" });
    }
    if (user.roles.length === 0) items.push({ href: "/me", label: "nav.myCourses" });
    // As in the prototype: students and teachers also get the catalogue.
    if (!isAdminRole(user.roles)) items.push({ href: "/courses", label: "nav.courses" });
  } else {
    items.push({ href: "/", label: "nav.home" }, { href: "/courses", label: "nav.courses" });
  }

  const role = user ? primaryRole(user.roles) : "student";
  const displayName = user?.fullName || user?.email || "";

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1120px] flex-wrap items-center gap-2 px-[18px] py-2.5 md:gap-3.5">
        <Link href={user ? homePath(user.roles) : "/"} className="mr-auto flex items-center gap-2.5 no-underline">
          <Logo size={42} priority className="rounded-[10px]" />
          <span>
            <b className="block text-base leading-tight text-navy">{t("common.brand")}</b>
            <small className="block text-[0.74rem] font-semibold tracking-[0.02em] text-gold-deep">
              {t("common.brandSub")}
            </small>
          </span>
        </Link>

        <MainNav items={items} />

        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          {user ? (
            <>
              <span className="flex items-center gap-2 text-[0.88rem] font-semibold leading-tight text-navy">
                <Avatar name={displayName} role={role} size="sm" />
                <span className="hidden max-w-[160px] truncate md:block">
                  {displayName}
                  <small className="block text-[0.74rem] font-medium text-muted">{t(`roles.${role}`)}</small>
                </span>
              </span>
              <form action={signOut}>
                <input type="hidden" name="locale" value={locale} />
                <button type="submit" className={buttonClasses({ variant: "ghost", size: "sm" })}>
                  {t("common.logout")}
                </button>
              </form>
            </>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">
                {t("common.login")}
              </ButtonLink>
              <ButtonLink href="/register" variant="gold" size="sm">
                {t("common.register")}
              </ButtonLink>
            </>
          )}
        </div>
      </div>
      <KabaBand />
    </header>
  );
}
