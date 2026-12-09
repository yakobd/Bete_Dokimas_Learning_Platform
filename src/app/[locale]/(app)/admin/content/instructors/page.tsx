import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { StudioPage, requireAdmin } from "@/components/studio/StudioPage";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormAlert } from "@/components/ui/FormAlert";
import { localized, publicMediaUrl } from "@/lib/content/text";
import type { InstructorRow } from "@/lib/content/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("studio.instructors") };
}

type InstructorListRow = InstructorRow & { courses: { count: number }[] };

export default async function InstructorsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const gate = await requireAdmin("/admin/content/instructors");
  if (gate.denied) return gate.denied;

  const t = await getTranslations();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("instructors").select("*, courses(count)").order("created_at");
  const instructors = (data ?? []) as InstructorListRow[];

  return (
    <StudioPage
      crumbs={[{ href: "/admin/content/instructors", label: t("studio.instructors") }]}
      title={t("studio.instructors")}
      subtitle={t("studio.instructorsSub")}
      actions={
        <ButtonLink href="/admin/content/instructors/new" variant="gold" size="sm">
          + {t("studio.newInstructor")}
        </ButtonLink>
      }
    >
      {error ? <FormAlert tone="error">{t("common.errGeneric")}</FormAlert> : null}
      {instructors.length === 0 && !error ? <EmptyState>{t("studio.noInstructors")}</EmptyState> : null}
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {instructors.map((instructor) => {
          const name = localized(locale, instructor.name_am, instructor.name_en);
          const photo = publicMediaUrl(instructor.photo_path);
          return (
            <li key={instructor.id}>
              <Link
                href={`/admin/content/instructors/${instructor.id}`}
                className="flex h-full items-center gap-3 rounded-card border border-line bg-white p-4 no-underline hover:shadow-card"
              >
                {photo ? (
                  <Image src={photo} alt="" width={56} height={56} className="h-14 w-14 flex-none rounded-full object-cover" />
                ) : (
                  <Avatar name={name} role="teacher" />
                )}
                <span className="min-w-0">
                  <b className="block break-words text-navy">{name}</b>
                  <span className="block text-[0.85rem] text-muted">{localized(locale, instructor.role_am, instructor.role_en)}</span>
                  <span className="block text-[0.8rem] text-muted">
                    {instructor.courses[0]?.count ?? 0} {t("studio.coursesN")}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </StudioPage>
  );
}
