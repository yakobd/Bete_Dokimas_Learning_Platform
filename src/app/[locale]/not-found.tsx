import { useTranslations } from "next-intl";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function LocaleNotFound() {
  const t = useTranslations("common");

  return (
    <>
      <SiteHeader />
      <main className="px-[18px] py-[60px] text-center">
        <Icon name="cross" className="mx-auto mb-3 block !h-[54px] !w-[54px] text-gold-deep" />
        <h1 className="mb-4 text-[clamp(1.25rem,3vw,1.6rem)]">{t("notFound")}</h1>
        <ButtonLink href="/">{t("backHome")}</ButtonLink>
      </main>
      <SiteFooter />
    </>
  );
}
