import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { KabaBand } from "@/components/brand/KabaBand";
import { Logo } from "@/components/brand/Logo";
import { fontVariables } from "../fonts";

// Pages that email links open (/auth/confirm). They sit outside /am and /en
// on purpose: a language redirect must never touch the one-time code in the
// link. The language comes from the link's ?lang= (set by the proxy).

export const viewport: Viewport = {
  themeColor: "#20283B",
  width: "device-width",
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: `${t("common.brand")} · ${t("common.brandSub")}`,
    robots: { index: false, follow: false },
    // Keep the one-time code out of any other site's logs.
    referrer: "no-referrer",
  };
}

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);

  return (
    <html lang={locale} className={fontVariables}>
      <body>
        <NextIntlClientProvider>
          <header className="bg-white">
            <div className="mx-auto flex max-w-[1120px] items-center gap-2.5 px-[18px] py-2.5">
              <Logo size={42} priority className="rounded-[10px]" />
              <span>
                <b className="block text-base leading-tight text-navy">{t("common.brand")}</b>
                <small className="block text-[0.74rem] font-semibold tracking-[0.02em] text-gold-deep">
                  {t("common.brandSub")}
                </small>
              </span>
            </div>
            <KabaBand />
          </header>
          <main className="min-h-[70vh]">{children}</main>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
