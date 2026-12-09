import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { StudioPage, requireAdmin } from "@/components/studio/StudioPage";
import { ImageUpload } from "@/components/studio/ImageUpload";
import { Card } from "@/components/ui/Card";
import { localized } from "@/lib/content/text";
import type { InstructorRow } from "@/lib/content/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { InstructorForm, type TeacherOption } from "./InstructorForm";

type Params = Promise<{ locale: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("studio.instructor") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Create (id "new") or edit an instructor card. */
export default async function InstructorPage({ params }: { params: Params }) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  const gate = await requireAdmin(`/admin/content/instructors/${id}`);
  if (gate.denied) return gate.denied;
  const t = await getTranslations();
  const supabase = await createSupabaseServerClient();

  let instructor: InstructorRow | null = null;
  let courseCount = 0;
  if (id !== "new") {
    if (!UUID.test(id)) notFound();
    const [{ data }, { count }] = await Promise.all([
      supabase.from("instructors").select("*").eq("id", id).maybeSingle(),
      supabase.from("courses").select("id", { count: "exact", head: true }).eq("instructor_id", id),
    ]);
    if (!data) notFound();
    instructor = data as InstructorRow;
    courseCount = count ?? 0;
  }

  // Teacher accounts this card can be linked to (for their teacher dashboard).
  const { data: roleRows } = await supabase.from("user_roles").select("user_id").eq("role", "teacher");
  const teacherIds = (roleRows ?? []).map((row) => row.user_id as string);
  const { data: profiles } = teacherIds.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", teacherIds).order("full_name")
    : { data: [] };
  const teachers = (profiles ?? []) as TeacherOption[];

  const name = instructor ? localized(locale, instructor.name_am, instructor.name_en) : t("studio.newInstructor");

  return (
    <StudioPage
      crumbs={[
        { href: "/admin/content/instructors", label: t("studio.instructors") },
        { href: `/admin/content/instructors/${id}`, label: name },
      ]}
      title={name}
    >
      {instructor ? (
        <Card className="mb-4 max-w-[860px]">
          <ImageUpload
            table="instructors"
            column="photo_path"
            rowId={instructor.id}
            folder={`instructors/${instructor.id}`}
            path={instructor.photo_path}
            label={t("studio.photo")}
            aspect="aspect-square max-w-[200px]"
          />
        </Card>
      ) : null}
      <InstructorForm instructor={instructor} teachers={teachers} courseCount={courseCount} />
    </StudioPage>
  );
}
