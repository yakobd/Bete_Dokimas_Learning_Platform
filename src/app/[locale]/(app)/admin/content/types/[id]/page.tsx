import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { StudioPage, requireAdmin } from "@/components/studio/StudioPage";
import { localized } from "@/lib/content/text";
import type { CourseTypeRow } from "@/lib/content/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CourseTypeForm } from "./CourseTypeForm";

type Params = Promise<{ locale: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("studio.courseType") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Create (id "new") or edit a course type. */
export default async function CourseTypePage({ params }: { params: Params }) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  const gate = await requireAdmin(`/admin/content/types/${id}`);
  if (gate.denied) return gate.denied;
  const t = await getTranslations();

  let type: CourseTypeRow | null = null;
  let courseCount = 0;
  let nextPosition = 0;
  const supabase = await createSupabaseServerClient();

  if (id === "new") {
    const { data } = await supabase.from("course_types").select("position").order("position", { ascending: false }).limit(1);
    nextPosition = ((data?.[0]?.position as number | undefined) ?? -1) + 1;
  } else {
    if (!UUID.test(id)) notFound();
    const [{ data }, { count }] = await Promise.all([
      supabase.from("course_types").select("*").eq("id", id).maybeSingle(),
      supabase.from("courses").select("id", { count: "exact", head: true }).eq("type_id", id),
    ]);
    if (!data) notFound();
    type = data as CourseTypeRow;
    courseCount = count ?? 0;
  }

  return (
    <StudioPage
      crumbs={[{ href: `/admin/content/types/${id}`, label: type ? localized(locale, type.title_am, type.title_en) : t("studio.newType") }]}
      title={type ? localized(locale, type.title_am, type.title_en) : t("studio.newType")}
      subtitle={t("studio.courseTypeSub")}
    >
      <CourseTypeForm type={type} nextPosition={nextPosition} courseCount={courseCount} />
    </StudioPage>
  );
}
