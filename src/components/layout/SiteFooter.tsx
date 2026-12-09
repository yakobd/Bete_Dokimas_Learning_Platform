import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/Logo";
import { KabaBand } from "@/components/brand/KabaBand";
import { Icon } from "@/components/ui/Icon";

export async function SiteFooter() {
  const t = await getTranslations();

  return (
    <footer>
      <KabaBand />
      <div className="bg-navy pb-10 pt-[30px] text-[0.9rem] text-[#cfc8ba]">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-5 px-[18px]">
          <div className="flex items-center gap-2.5">
            <Logo size={46} className="rounded-[10px]" />
            <div>
              <b className="text-white">
                {t("common.brand")} · {t("common.brandSub")}
              </b>
              <div>{t("landing.footerAbout")}</div>
            </div>
          </div>
          <div className="space-y-1">
            <a href="tel:+251961008600" className="flex items-center gap-2 no-underline" dir="ltr">
              <Icon name="phone" /> +251961008600
            </a>
            <a href="https://betedokimas.com" className="flex items-center gap-2 no-underline">
              <Icon name="globe" /> betedokimas.com
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
