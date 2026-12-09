import Image from "next/image";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { KabaBand } from "@/components/brand/KabaBand";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import { localized, publicMediaUrl } from "@/lib/content/text";
import type { InstructorRow } from "@/lib/content/types";

/** The navy band at the top of catalogue pages (the prototype's "phero"). */
export function PageHero({
  back,
  title,
  lead,
  children,
}: {
  back?: { href: string; label: string };
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <section className="bg-navy py-[30px] text-[#e9e4da]">
        <div className="mx-auto max-w-[1120px] px-[18px]">
          {back ? (
            <Link href={back.href} className="mb-2 inline-block text-[0.88rem] text-gold no-underline hover:underline">
              ← {back.label}
            </Link>
          ) : null}
          <h1 className="mb-2 break-words text-white">{title}</h1>
          {lead ? <p className="m-0 max-w-[720px] text-[1.05rem] opacity-95">{lead}</p> : null}
          {children}
        </div>
      </section>
      <KabaBand />
    </>
  );
}

/** "2 h 15 min" / "2 ሰዓት 15 ደቂቃ". */
export async function TotalDuration({ seconds }: { seconds: number }) {
  const t = await getTranslations();
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return <>{h > 0 ? t("course.durHM", { h, m }) : t("course.durM", { m })}</>;
}

/** Instructor photo, or initials on the teacher colour. */
export function InstructorPhoto({
  instructor,
  locale,
  size = 64,
}: {
  instructor: Pick<InstructorRow, "name_am" | "name_en" | "photo_path">;
  locale: string;
  size?: 40 | 64;
}) {
  const url = publicMediaUrl(instructor.photo_path);
  const name = localized(locale, instructor.name_am, instructor.name_en);
  if (url) {
    return (
      <Image
        src={url}
        alt=""
        width={size}
        height={size}
        className="flex-none rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return <Avatar name={name} role="teacher" size={size === 64 ? "lg" : "md"} />;
}

/** Course count chip on a type card ("2 teachers"). */
export async function TeacherCount({ n }: { n: number }) {
  const t = await getTranslations();
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-tint px-2.5 py-0.5 text-[0.76rem] font-semibold text-[#776641]">
      <Icon name="users" /> {n} {n === 1 ? t("landing.teacher1") : t("landing.teachersN")}
    </span>
  );
}
