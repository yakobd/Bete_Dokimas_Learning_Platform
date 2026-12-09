import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/Logo";
import { KabaBand } from "@/components/brand/KabaBand";
import { LanguageSwitcher } from "./LanguageSwitcher";

// Phase 0 header: brand and language switch. Navigation and the signed-in
// user's name and role are added in Phase 1.
export async function SiteHeader() {
  const t = await getTranslations("common");

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1120px] items-center gap-3.5 px-[18px] py-2.5">
        <Link href="/" className="mr-auto flex items-center gap-2.5 no-underline">
          <Logo size={42} priority className="rounded-[10px]" />
          <span>
            <b className="block text-base leading-tight text-navy">{t("brand")}</b>
            <small className="block text-[0.74rem] font-semibold tracking-[0.02em] text-gold-deep">
              {t("brandSub")}
            </small>
          </span>
        </Link>
        <LanguageSwitcher />
      </div>
      <KabaBand />
    </header>
  );
}
