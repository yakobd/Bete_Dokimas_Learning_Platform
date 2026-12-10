import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ProgressBar } from "@/components/learning/Progress";
import { getMyAccess } from "@/lib/access/access";
import { localized } from "@/lib/content/text";
import { getDashboardCourses } from "@/lib/learning/data";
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
  let partnerId: string | null = null;
  if (user.coupleId) {
    const supabase = await createSupabaseServerClient();
    const [coupleResult, partnerResult] = await Promise.all([
      supabase.from("couples").select("id, invite_code, wedding_date").eq("id", user.coupleId).maybeSingle(),
      supabase.from("profiles").select("id, full_name").eq("couple_id", user.coupleId).neq("id", user.id).maybeSingle(),
    ]);
    couple = coupleResult.data as CoupleRow | null;
    const partner = partnerResult.data as { id: string; full_name: string } | null;
    partnerName = partner?.full_name || null;
    partnerId = partner?.id ?? null;
  }

  // Approved courses with this person's progress, and the partner's beside it.
  const access = await getMyAccess(user.id);
  const approvedIds = [...access.values()].filter((a) => a.status === "approved").map((a) => a.courseId);
  const learning = await getDashboardCourses(approvedIds, user.id, partnerId);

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
            <MyCourses
              userId={user.id}
              hasPartner={Boolean(user.coupleId)}
              canRequest={user.roles.length === 0}
              learning={learning}
              locale={locale}
            />
          </div>
          <aside>
            <CoupleCard
              myName={user.fullName || user.email}
              partnerName={partnerName}
              coupleId={couple?.id ?? null}
              inviteCode={couple?.invite_code ?? null}
              weddingDate={couple?.wedding_date ?? null}
            >
              {partnerName && learning.length > 0 ? (
                <div className="mb-3">
                  <h4 className="mt-1 mb-1 text-[0.88rem]">{t("dashboard.partnerProgress")}</h4>
                  {learning.map((item) => (
                    <div key={item.course.id} className="mt-2.5">
                      <div className="break-words text-[0.85rem] text-muted">
                        {localized(locale, item.course.title_am, item.course.title_en)}
                      </div>
                      {[
                        { who: t("common.you"), percent: item.percent },
                        { who: partnerName.split(" ")[0], percent: item.partnerPercent ?? 0 },
                      ].map((line) => (
                        <div key={line.who} className="mt-1 flex items-center gap-2 text-[0.82rem]">
                          <span className="w-[72px] flex-none truncate">{line.who}</span>
                          <ProgressBar percent={line.percent} />
                          <span className="w-[36px] flex-none text-right">{line.percent}%</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : null}
            </CoupleCard>
            <p className="mt-4 text-center text-[0.84rem]">
              <Link href="/delete-account" className="text-muted">
                {t("account.deleteButton")}
              </Link>
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
