import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getCurrentUser } from "@/lib/auth/session";
import { DeleteAccountButton } from "./DeleteAccountButton";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("account.deleteTitle") };
}

// How to delete an account, and the button itself for signed-in students
// (decision 22). Visitors see the explanation too: this page is the web link
// Google Play asks for.
export default async function DeleteAccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user] = await Promise.all([getTranslations(), getCurrentUser()]);

  return (
    <section className="py-7">
      <div className="mx-auto max-w-[640px] px-[18px]">
        <h1 className="mb-3">{t("account.deleteTitle")}</h1>
        <Card>
          <p className="mt-0 font-semibold text-navy">{t("account.deleteIntro")}</p>
          <p>{t("account.deleteWhat")}</p>
          <p>{t("account.deletePartner")}</p>
          {!user ? (
            <>
              <p className="text-muted">{t("account.deleteHow")}</p>
              <ButtonLink href={{ pathname: "/login", query: { next: "/delete-account" } }}>{t("common.login")}</ButtonLink>
            </>
          ) : user.roles.length > 0 ? (
            <p className="mb-0 font-medium text-bad">{t("account.deleteStaff")}</p>
          ) : (
            <DeleteAccountButton />
          )}
        </Card>
      </div>
    </section>
  );
}
