import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CoupleCard } from "./CoupleCard";
import { MyCourses } from "./MyCourses";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale });
  return { title: t("nav.myCourses") };
}

// The couple's dashboard: their courses and requests, and the couple card.
// Staff have no requests (they open courses through their role), so they get
// no Request buttons; the database refuses staff requests anyway.
export default async function MyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user] = await Promise.all([getTranslations(), getCurrentUser()]);

  if (!user) return <AccessDenied kind="login" next="/me" />;

  // Row Level Security returns only this person's couple and partner.
  type CoupleRow = { id: string; invite_code: string | null; wedding_date: string | null };
  let couple: CoupleRow | null = null;
  let partnerName: string | null = null;
  if (user.coupleId) {
    const supabase = await createSupabaseServerClient();
    const [coupleResult, partnerResult] = await Promise.all([
      supabase.from("couples").select("id, invite_code, wedding_date").eq("id", user.coupleId).maybeSingle(),
      supabase.from("profiles").select("full_name").eq("couple_id", user.coupleId).neq("id", user.id).maybeSingle(),
    ]);
    couple = coupleResult.data as CoupleRow | null;
    partnerName = (partnerResult.data as { full_name: string } | null)?.full_name || null;
  }

  const firstName = user.fullName.split(" ")[0] || user.email;

  return (
    <>
      <section className="border-b border-line bg-[linear-gradient(135deg,var(--color-cream),var(--color-lavender))] py-[30px]">
        <div className="mx-auto max-w-[1120px] px-[18px]">
          <h1 className="mb-1">
            {t("dashboard.welcome")}, {firstName}
          </h1>
          <p className="m-0 text-muted">{t("dashboard.dashSub")}</p>
        </div>
      </section>
      <section className="py-[26px]">
        <div className="mx-auto grid max-w-[1120px] grid-cols-1 gap-[26px] px-[18px] lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <MyCourses userId={user.id} hasPartner={Boolean(user.coupleId)} canRequest={user.roles.length === 0} locale={locale} />
          </div>
          <aside>
            <CoupleCard
              myName={user.fullName || user.email}
              partnerName={partnerName}
              coupleId={couple?.id ?? null}
              inviteCode={couple?.invite_code ?? null}
              weddingDate={couple?.wedding_date ?? null}
            />
          </aside>
        </div>
      </section>
    </>
  );
}
