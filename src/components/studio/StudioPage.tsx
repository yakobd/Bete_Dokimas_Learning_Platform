import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
import { homePath, isAdminRole } from "@/lib/auth/roles";

/**
 * The signed-in admin, or the screen to show instead. The database refuses
 * content writes from anyone else anyway; this only keeps the page honest.
 */
export async function requireAdmin(next: string): Promise<{ user: CurrentUser; denied?: never } | { user?: never; denied: ReactNode }> {
  const user = await getCurrentUser();
  if (!user) return { denied: <AccessDenied kind="login" next={next} /> };
  if (!isAdminRole(user.roles)) return { denied: <AccessDenied kind="role" homeHref={homePath(user.roles)} /> };
  return { user };
}

export type Crumb = { href: string; label: string };

/** Page frame of the content studio: breadcrumbs, title, optional actions. */
export async function StudioPage({
  crumbs = [],
  title,
  subtitle,
  actions,
  children,
}: {
  crumbs?: Crumb[];
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const t = await getTranslations();
  const trail: Crumb[] = [{ href: "/admin/content", label: t("admin.contentTitle") }, ...crumbs];

  return (
    <section className="py-7">
      <div className="mx-auto max-w-[1120px] px-[18px]">
        {crumbs.length > 0 ? (
          <nav aria-label={t("studio.breadcrumbs")} className="mb-2 flex flex-wrap items-center gap-1.5 text-[0.85rem] text-muted">
            {trail.map((crumb, i) => (
              <span key={crumb.href} className="flex min-w-0 items-center gap-1.5">
                {i > 0 ? <span aria-hidden="true">›</span> : null}
                <Link href={crumb.href} className="max-w-[220px] truncate text-muted no-underline hover:text-navy">
                  {crumb.label}
                </Link>
              </span>
            ))}
          </nav>
        ) : null}
        <div className="mb-[18px] flex flex-wrap items-end justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="mb-1 break-words">{title}</h1>
            {subtitle ? <p className="m-0 text-muted">{subtitle}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
        {children}
      </div>
    </section>
  );
}
