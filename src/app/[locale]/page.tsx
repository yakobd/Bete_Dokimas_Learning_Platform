import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Logo } from "@/components/brand/Logo";
import { KabaBand } from "@/components/brand/KabaBand";
import { SocialIcon } from "@/components/brand/SocialIcon";
import { Vine } from "@/components/brand/Vine";
import { TypeCards } from "@/components/catalogue/TypeCards";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { IntroVideo } from "@/components/video/IntroVideo";
import { ButtonLink } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { homePath } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/session";
import { PHONE, PHONE_HREF, SOCIAL_LINKS, WEBSITE, WEBSITE_HREF, WHATSAPP_HREF } from "@/lib/contact";
import { getCourseTypes } from "@/lib/content/catalogue";
import { localized } from "@/lib/content/text";
import { getSiteVideo } from "@/lib/content/site";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return pageMetadata({
    locale,
    path: "/",
    title: { absolute: `${t("common.brand")} · ${t("landing.heroTitle")}` },
    description: t("landing.heroSub"),
  });
}

const FEATURES: { key: "f_teach" | "f_media" | "f_ask" | "f_track"; icon: IconName }[] = [
  { key: "f_teach", icon: "book" },
  { key: "f_media", icon: "play" },
  { key: "f_ask", icon: "chat" },
  { key: "f_track", icon: "chart" },
];

const sectionHead = "mb-[26px] text-center";
const h2 = "text-[clamp(1.25rem,3vw,1.6rem)]";

// The public landing page, as in the prototype: hero, the intro video (when
// the super admin has set one, decision 23), how it works, course types, what
// you get, the verse, questions and answers, and contact.
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  // The [locale] layout has already rejected anything but "am" or "en".
  setRequestLocale(locale as Locale);
  const [t, user, allTypes, siteVideo] = await Promise.all([
    getTranslations(),
    getCurrentUser(),
    getCourseTypes(),
    getSiteVideo(),
  ]);
  const types = allTypes.filter((type) => type.published);
  const introVideo = localized(locale, siteVideo.am, siteVideo.en);

  const contacts = [
    { key: "phone", label: `${t("landing.call")} · ${PHONE}`, href: PHONE_HREF, icon: <Icon name="phone" />, ltr: true },
    { key: "whatsapp", label: "WhatsApp", href: WHATSAPP_HREF, icon: <SocialIcon name="whatsapp" /> },
    ...SOCIAL_LINKS.map((s) => ({ key: s.key, label: s.label, href: s.href, icon: <SocialIcon name={s.key} /> })),
    { key: "web", label: `${t("landing.website")} · ${WEBSITE}`, href: WEBSITE_HREF, icon: <Icon name="globe" /> },
  ];

  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="hero-glow overflow-hidden pb-10 pt-[46px] text-[#e9e4da]">
          <div className="mx-auto grid max-w-[1120px] items-center gap-[30px] px-[18px] md:grid-cols-[1.25fr_0.75fr]">
            <div>
              <span className="mb-2.5 inline-block rounded-full border border-gold/45 px-3 py-[3px] text-[0.85rem] font-semibold tracking-[0.04em] text-gold">
                {t("landing.heroEyebrow")}
              </span>
              <h1 className="mb-3 text-[clamp(1.9rem,5.4vw,3rem)] text-white">{t("landing.heroTitle")}</h1>
              <p className="text-[1.07rem] opacity-95">{t("landing.heroSub")}</p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <ButtonLink href="/courses" variant="gold">
                  {t("landing.browse")}
                </ButtonLink>
                {user ? (
                  <ButtonLink href={homePath(user.roles)} variant="onDark">
                    {t("landing.goToMine")}
                  </ButtonLink>
                ) : (
                  <ButtonLink href="/register" variant="onDark">
                    {t("common.register")}
                  </ButtonLink>
                )}
              </div>
              <p className="mt-[18px] flex items-center gap-2 text-[0.86rem] text-gold">
                <Icon name="cross" /> {t("landing.heroMeta")}
              </p>
            </div>
            <div className="w-[70%] max-w-[300px] justify-self-center">
              <Logo
                size={300}
                priority
                main
                alt="ቤተ ዶኪማስ · Bete Dokimas"
                className="h-auto w-full rounded-[28px] border border-gold/35 shadow-[0_20px_60px_rgba(0,0,0,0.35)]"
              />
            </div>
          </div>
        </section>
        <KabaBand />

        {introVideo ? (
          <section className="pt-[44px]">
            <div className="mx-auto max-w-[820px] px-[18px]">
              <h2 className={`${h2} mb-4 text-center`}>{t("landing.videoTitle")}</h2>
              <IntroVideo videoId={introVideo} title={t("common.brand")} />
            </div>
          </section>
        ) : null}

        {/* How it works */}
        <section className="py-[46px]">
          <div className="mx-auto max-w-[1120px] px-[18px]">
            <div className={sectionHead}>
              <h2 className={h2}>{t("landing.howTitle")}</h2>
              <p className="text-muted">{t("landing.howSub")}</p>
              <Vine />
            </div>
            <ol className="m-0 grid list-none gap-4 p-0 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
              {([1, 2, 3, 4] as const).map((n) => (
                <li key={n} className="rounded-card border border-line bg-white p-5">
                  <span className="mb-2.5 grid h-[34px] w-[34px] place-items-center rounded-full bg-navy font-bold text-gold">
                    {n}
                  </span>
                  <h3 className="mb-1 text-[1.08rem]">{t(`landing.how${n}`)}</h3>
                  <p className="text-[0.93rem] text-muted">{t(`landing.how${n}d`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Course types */}
        {types.length > 0 ? (
          <section className="bg-cream py-[46px]">
            <div className="mx-auto max-w-[1120px] px-[18px]">
              <div className={sectionHead}>
                <h2 className={h2}>{t("landing.typesTitle")}</h2>
                <p className="text-muted">{t("landing.typesSub")}</p>
                <Vine />
              </div>
              <TypeCards types={types} locale={locale} />
            </div>
          </section>
        ) : null}

        {/* What you get */}
        <section className="py-[46px]">
          <div className="mx-auto max-w-[1120px] px-[18px]">
            <div className={sectionHead}>
              <h2 className={h2}>{t("landing.whyTitle")}</h2>
              <Vine />
            </div>
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
              {FEATURES.map((f) => (
                <div key={f.key} className="rounded-card border border-line bg-white p-5">
                  <Icon name={f.icon} className="mb-2 h-[30px] w-[30px] text-gold-deep" />
                  <h3 className="mb-1 text-[1.05rem]">{t(`landing.${f.key}`)}</h3>
                  <p className="text-[0.93rem] text-muted">{t(`landing.${f.key}d`)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* The verse */}
        <section className="bg-navy py-[38px] text-center text-[#efe9dd]">
          <div className="mx-auto max-w-[1120px] px-[18px]">
            <Vine />
            <blockquote className="mx-auto my-3 max-w-[720px] text-[1.15rem] font-medium">
              {t("landing.verse")}
              <cite className="mt-2 block text-[0.9rem] not-italic text-gold">{t("landing.verseRef")}</cite>
            </blockquote>
            <Vine />
          </div>
        </section>

        {/* Questions and answers */}
        <section className="py-[46px]">
          <div className="mx-auto max-w-[760px] px-[18px]">
            <div className={sectionHead}>
              <h2 className={h2}>{t("landing.faqTitle")}</h2>
              <Vine />
            </div>
            {([1, 2, 3, 4] as const).map((n) => (
              <details key={n} className="group mb-2.5 rounded-xl border border-line bg-white px-[18px] py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-navy [&::-webkit-details-marker]:hidden">
                  {t(`landing.faq${n}`)}
                  <span aria-hidden="true" className="text-gold-deep transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mb-0 mt-2.5 text-muted">{t(`landing.faq${n}a`)}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="bg-cream py-[46px]">
          <div className="mx-auto max-w-[760px] px-[18px]">
            <div className={sectionHead}>
              <h2 className={h2}>{t("landing.contactTitle")}</h2>
              <p className="text-muted">{t("landing.contactSub")}</p>
              <Vine />
            </div>
            <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
              {contacts.map((c) => (
                <li key={c.key}>
                  <a
                    href={c.href}
                    {...(c.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="flex min-h-[48px] items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 font-semibold text-navy no-underline hover:bg-gold-tint"
                  >
                    <span className="flex-none text-gold-deep">{c.icon}</span>
                    <span className="min-w-0 break-words" dir={c.ltr ? "ltr" : undefined}>
                      {c.label}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
