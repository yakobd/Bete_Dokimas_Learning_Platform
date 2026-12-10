"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { fieldClasses } from "@/components/ui/TextField";

/** Picks one course or all; the choice lives in the address, so it can be shared. */
export function CourseFilter({
  value,
  tab,
  courses,
}: {
  value: string;
  tab: string;
  courses: { id: string; title: string }[];
}) {
  const t = useTranslations();
  const router = useRouter();

  return (
    <select
      aria-label={t("admin.allCourses")}
      className={`${fieldClasses} mt-0 w-auto max-w-full`}
      value={value}
      onChange={(e) => {
        const query: Record<string, string> = {};
        if (e.target.value) query.course = e.target.value;
        if (tab !== "progress") query.tab = tab;
        router.push({ pathname: "/admin/students", query });
      }}
    >
      <option value="">{t("admin.allCourses")}</option>
      {courses.map((c) => (
        <option key={c.id} value={c.id}>
          {c.title}
        </option>
      ))}
    </select>
  );
}
