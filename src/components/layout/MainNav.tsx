"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

export type NavItem = {
  href: "/" | "/courses" | "/me" | "/teacher" | "/admin" | "/admin/content" | "/super/staff";
  label: "nav.home" | "nav.courses" | "nav.myCourses" | "nav.teacherHome" | "nav.overview" | "nav.content" | "nav.staff";
};

// The pill navigation from the prototype. On phones it becomes its own
// full-width row under the brand and scrolls sideways.
export function MainNav({ items }: { items: NavItem[] }) {
  const t = useTranslations();
  const pathname = usePathname();

  if (items.length === 0) return null;

  // The most specific matching link is the current one (/admin/content beats /admin).
  // Course type pages (/types/...) belong to the catalogue.
  const path = pathname.startsWith("/types/") ? "/courses/" : pathname;
  const matches = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
  const current = items
    .map((item) => item.href)
    .filter(matches)
    .sort((a, b) => b.length - a.length)[0];

  return (
    <nav className="order-3 flex w-full gap-1 overflow-x-auto [scrollbar-width:none] md:order-none md:w-auto">
      {items.map((item) => {
        const active = item.href === current;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-3 py-[7px] text-[0.92rem] font-medium no-underline ${
              active ? "bg-navy text-white" : "text-navy hover:bg-gold-tint"
            }`}
          >
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
