import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/Logo";
import { KabaBand } from "@/components/brand/KabaBand";
import { SocialIcon } from "@/components/brand/SocialIcon";
import { Icon } from "@/components/ui/Icon";
import { PHONE, PHONE_HREF, SOCIAL_LINKS, WEBSITE, WEBSITE_HREF, WHATSAPP_HREF } from "@/lib/contact";

export async function SiteFooter() {
  const t = await getTranslations();
  const socials = [{ key: "whatsapp" as const, label: "WhatsApp", href: WHATSAPP_HREF }, ...SOCIAL_LINKS];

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
            <a href={PHONE_HREF} className="flex items-center gap-2 no-underline" dir="ltr">
              <Icon name="phone" /> {PHONE}
            </a>
            <a href={WEBSITE_HREF} className="flex items-center gap-2 no-underline">
              <Icon name="globe" /> {WEBSITE}
            </a>
          </div>
        </div>
        <div className="mx-auto mt-5 flex max-w-[1120px] flex-wrap items-center justify-between gap-4 border-t border-white/10 px-[18px] pt-4">
          <nav className="flex flex-wrap gap-x-4 gap-y-1.5 text-[0.85rem]">
            <Link href="/privacy" className="no-underline hover:text-white">
              {t("legal.privacy")}
            </Link>
            <Link href="/terms" className="no-underline hover:text-white">
              {t("legal.terms")}
            </Link>
            <Link href="/delete-account" className="no-underline hover:text-white">
              {t("account.deleteTitle")}
            </Link>
          </nav>
          <div className="flex gap-2">
            {socials.map((s) => (
              <a
                key={s.key}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                className="grid h-11 w-11 place-items-center rounded-full border border-white/20 text-[#cfc8ba] hover:border-gold hover:text-gold"
              >
                <SocialIcon name={s.key} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
