import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import type { Locale } from "@/i18n/routing";
import { Logo } from "@/components/brand/Logo";
import { KabaBand } from "@/components/brand/KabaBand";
import { Vine } from "@/components/brand/Vine";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Icon } from "@/components/ui/Icon";

// Phase 0 placeholder landing page: the prototype's hero and "how it works",
// with a "coming soon" note instead of the browse/register buttons.
// The full landing page is built in Phase 6.
export default function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  // The [locale] layout has already rejected anything but "am" or "en".
  setRequestLocale(locale as Locale);
  const t = useTranslations("landing");

  const steps = [1, 2, 3, 4] as const;

  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero-glow overflow-hidden pb-10 pt-[46px] text-[#e9e4da]">
          <div className="mx-auto grid max-w-[1120px] items-center gap-[30px] px-[18px] md:grid-cols-[1.25fr_0.75fr]">
            <div>
              <span className="mb-2.5 inline-block rounded-full border border-gold/45 px-3 py-[3px] text-[0.85rem] font-semibold tracking-[0.04em] text-gold">
                {t("heroEyebrow")}
              </span>
              <h1 className="mb-3 text-[clamp(1.9rem,5.4vw,3rem)] text-white">{t("heroTitle")}</h1>
              <p className="text-[1.07rem] opacity-95">{t("heroSub")}</p>
              <div className="mt-5 inline-flex items-center gap-2.5 rounded-2xl border border-gold/40 bg-white/5 px-4 py-3">
                <Icon name="hour" className="text-gold" />
                <div>
                  <b className="block text-white">{t("comingSoonTitle")}</b>
                  <span className="text-[0.9rem]">{t("comingSoonD")}</span>
                </div>
              </div>
              <p className="mt-[18px] flex items-center gap-2 text-[0.86rem] text-gold">
                <Icon name="cross" /> {t("heroMeta")}
              </p>
            </div>
            <div className="w-[70%] max-w-[300px] justify-self-center">
              <Logo
                size={300}
                priority
                alt="ቤተ ዶኪማስ · Bete Dokimas"
                className="h-auto w-full rounded-[28px] border border-gold/35 shadow-[0_20px_60px_rgba(0,0,0,0.35)]"
              />
            </div>
          </div>
        </section>
        <KabaBand />

        <section className="py-[46px]">
          <div className="mx-auto max-w-[1120px] px-[18px]">
            <div className="mb-[26px] text-center">
              <h2 className="text-[clamp(1.25rem,3vw,1.6rem)]">{t("howTitle")}</h2>
              <p className="text-muted">{t("howSub")}</p>
              <Vine />
            </div>
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
              {steps.map((n) => (
                <div key={n} className="rounded-card border border-line bg-white p-5">
                  <span className="mb-2.5 grid h-[34px] w-[34px] place-items-center rounded-full bg-navy font-bold text-gold">
                    {n}
                  </span>
                  <h3 className="mb-1 text-[1.08rem]">{t(`how${n}`)}</h3>
                  <p className="text-[0.93rem] text-muted">{t(`how${n}d`)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-navy py-[38px] text-center text-[#efe9dd]">
          <div className="mx-auto max-w-[1120px] px-[18px]">
            <Vine />
            <blockquote className="mx-auto my-3 max-w-[720px] text-[1.15rem] font-medium">
              {t("verse")}
              <cite className="mt-2 block text-[0.9rem] not-italic text-gold">{t("verseRef")}</cite>
            </blockquote>
            <Vine />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
