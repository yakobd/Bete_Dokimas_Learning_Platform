import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { ToastProvider } from "@/components/ui/Toast";
import { isIndexable, siteUrl } from "@/lib/seo";
import { fontVariables } from "../fonts";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: "#20283B",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale });
  return {
    title: {
      default: `${t("common.brand")} · ${t("common.brandSub")}`,
      template: `%s · ${t("common.brand")}`,
    },
    description: t("landing.heroSub"),
    metadataBase: new URL(siteUrl()),
    // Search engines stay out until launch (Phase 7 sets ALLOW_INDEXING=true).
    robots: isIndexable() ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The browser gets every message except the long legal documents, which
  // only server pages render.
  const messages = await getMessages();
  const { privacyDoc: _privacy, termsDoc: _terms, ...legal } = messages.legal;
  void _privacy;
  void _terms;

  return (
    <html lang={locale} className={fontVariables}>
      <body>
        <NextIntlClientProvider messages={{ ...messages, legal }}>
          <ToastProvider>{children}</ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
