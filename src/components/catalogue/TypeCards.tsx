import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import type { CatalogueType } from "@/lib/content/catalogue";
import { courseTypeIcon } from "@/lib/content/icons";
import { localized } from "@/lib/content/text";
import { TeacherCount } from "./Catalogue";

/**
 * Course type cards, as on the prototype's landing and catalogue pages. The
 * card titles sit one level below the section's heading: h3 under the
 * landing's h2, h2 under the catalogue's h1.
 */
export async function TypeCards({
  types,
  locale,
  heading = "h3",
}: {
  types: CatalogueType[];
  locale: string;
  heading?: "h2" | "h3";
}) {
  const t = await getTranslations();
  const Title = heading;
  return (
    <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(250px,1fr))]">
      {types.map((type) => (
        <Link
          key={type.id}
          href={`/types/${type.slug}`}
          className="block rounded-card border border-line bg-white p-5 no-underline transition-[transform,box-shadow] duration-150 hover:-translate-y-[3px] hover:shadow-card"
        >
          <span className="mb-3 grid h-12 w-12 place-items-center rounded-[14px] bg-navy text-gold">
            <Icon name={courseTypeIcon(type.icon)} className="h-[26px] w-[26px]" />
          </span>
          <Title className="mb-1 text-[1.1rem]">{localized(locale, type.title_am, type.title_en)}</Title>
          <p className="text-[0.93rem] text-muted">{localized(locale, type.description_am, type.description_en)}</p>
          <span className="flex flex-wrap gap-1.5">
            <TeacherCount n={type.courseCount} />
            {!type.published ? <Badge>{t("common.draft")}</Badge> : null}
          </span>
        </Link>
      ))}
    </div>
  );
}
