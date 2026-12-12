import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { KabaBand } from "@/components/brand/KabaBand";
import { Vine } from "@/components/brand/Vine";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { TextAreaField, TextField } from "@/components/ui/TextField";
import { IntroVideo } from "@/components/video/IntroVideo";
import { formatCalendarDate, formatDate, type AppLocale } from "@/lib/formatDate";
import { ToastDemoButton } from "./ToastDemoButton";

// Development-only page showing every base component, for design review on
// a phone. Returns 404 in production builds.
export default async function DesignSystemPage({ params }: { params: Promise<{ locale: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { locale } = await params;
  const appLocale = locale as AppLocale;
  setRequestLocale(appLocale);
  const t = await getTranslations();

  const icons: IconName[] = [
    "check", "circle", "lock", "play", "pause", "book", "chat", "chart", "clock", "layers", "globe", "file",
    "upload", "spark", "cross", "users", "inbox", "shield", "crown", "rings", "home", "phone", "mail", "hour", "edit",
  ];

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[1120px] space-y-8 px-[18px] py-8">
        <div>
          <h1 className="text-[1.6rem]">Design system</h1>
          <p className="text-muted">Development only. Not shown in production.</p>
        </div>

        <section className="space-y-3">
          <h2 className="text-[1.25rem]">Buttons</h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button>{t("common.login")}</Button>
            <Button variant="gold">{t("common.register")}</Button>
            <Button variant="ghost">{t("common.cancel")}</Button>
            <Button variant="danger">{t("admin.revoke")}</Button>
            <Button disabled>{t("lesson.completeLesson")}</Button>
            <Button size="sm" variant="gold">
              <Icon name="check" /> {t("admin.approveBoth")}
            </Button>
            <ButtonLink href="/" variant="ghost" size="sm">
              {t("common.backHome")}
            </ButtonLink>
          </div>
          <div className="flex flex-wrap gap-2.5 rounded-card bg-navy p-4">
            <Button variant="gold">{t("landing.browse")}</Button>
            <Button variant="onDark">{t("common.register")}</Button>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-[1.25rem]">Badges</h2>
          <div className="flex flex-wrap gap-2">
            <Badge tone="warn">
              <Icon name="hour" /> {t("status.st_pending")}
            </Badge>
            <Badge tone="ok">{t("status.st_approved")}</Badge>
            <Badge tone="bad">{t("status.st_rejected")}</Badge>
            <Badge tone="mute">{t("status.st_revoked")}</Badge>
            <Badge tone="gold">{t("common.published")}</Badge>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <h3 className="mb-2 text-[1.08rem]">{t("auth.regTitle")}</h3>
            <TextField label={t("common.fullName")} placeholder={t("auth.phName")} />
            <TextField label={t("common.email")} type="email" placeholder="name@example.com" />
            <TextField
              label={t("auth.partnerCode")}
              hint={t("auth.partnerCodeHint")}
              error={t("auth.loginErr")}
              placeholder="XX-0000"
            />
            <TextAreaField label={t("lesson.tab_my")} placeholder={t("lesson.myNotesPh")} rows={3} />
            <ToastDemoButton label={t("common.submit")} message={t("toast.toastRequested")} />
          </Card>
          <Card>
            <Tabs
              items={[
                { id: "notes", label: t("lesson.tab_notes"), content: <p className="text-muted">{t("landing.f_mediad")}</p> },
                { id: "ex", label: t("lesson.tab_ex"), count: 2, content: <EmptyState>{t("lesson.noEx")}</EmptyState> },
                { id: "assign", label: t("lesson.tab_assign"), count: 1, content: <EmptyState>{t("lesson.noAssign")}</EmptyState> },
                { id: "q", label: t("lesson.tab_q"), content: <EmptyState>{t("lesson.noQ")}</EmptyState> },
                { id: "my", label: t("lesson.tab_my"), content: <p className="text-muted">{t("lesson.myNotesHint")}</p> },
              ]}
            />
          </Card>
        </section>

        <section className="space-y-3">
          <h2 className="text-[1.25rem]">Dates (Addis Ababa time)</h2>
          <Card className="space-y-1 text-[0.93rem]">
            <div>Now: {formatDate(new Date(), appLocale)}</div>
            <div>2026-09-10T22:30Z: {formatDate("2026-09-10T22:30:00Z", appLocale)}</div>
            <div>
              {t("dashboard.weddingDate")} 2027-01-24: {formatCalendarDate("2027-01-24", appLocale)}
            </div>
            <div>2027-09-11: {formatCalendarDate("2027-09-11", appLocale)}</div>
          </Card>
        </section>

        <section className="space-y-3">
          <h2 className="text-[1.25rem]">Icons</h2>
          <div className="flex flex-wrap gap-3 text-[1.4rem] text-navy">
            {icons.map((name) => (
              <span key={name} title={name}>
                <Icon name={name} />
              </span>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-[1.25rem]">Ornaments</h2>
          <KabaBand />
          <Vine />
        </section>

        <section className="max-w-[720px] space-y-3">
          <h2 className="text-[1.25rem]">Intro video (tap to play)</h2>
          {/* A public sample video (YouTube's first upload), only to show the block. */}
          <IntroVideo videoId="jNQXAC9IVRw" title="Sample" />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
