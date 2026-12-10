import { getMessages, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatCalendarDate, type AppLocale } from "@/lib/formatDate";

/** The day the privacy policy and terms were last changed (a calendar date). */
export const LEGAL_UPDATED = "2026-12-10";

type Doc = { intro: string; sections: Record<string, { title: string; body: string }> };

// A body is plain text from the message files: a blank line starts a new
// paragraph, and lines starting with "- " form a list.
function Body({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n\s*\n/).map((block, i) => {
        const lines = block.split("\n");
        if (lines.every((line) => line.startsWith("- "))) {
          return (
            <ul key={i} className="my-2.5 list-disc space-y-1.5 pl-5">
              {lines.map((line) => (
                <li key={line}>{line.slice(2)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="my-2.5">
            {block}
          </p>
        );
      })}
    </>
  );
}

/**
 * The privacy policy or the terms of use, in the page language. The texts
 * are read on the server only (the layout keeps them out of the browser).
 */
export async function LegalDocument({ doc, locale }: { doc: "privacyDoc" | "termsDoc"; locale: string }) {
  const [t, messages] = await Promise.all([getTranslations(), getMessages()]);
  const content = (messages.legal as unknown as Record<typeof doc, Doc>)[doc];
  const other =
    doc === "privacyDoc"
      ? { href: "/terms" as const, label: t("legal.terms") }
      : { href: "/privacy" as const, label: t("legal.privacy") };

  return (
    <section className="py-7">
      <article className="mx-auto max-w-[760px] px-[18px] leading-[1.75]">
        <h1 className="mb-1">{t(doc === "privacyDoc" ? "legal.privacy" : "legal.terms")}</h1>
        <p className="mt-0 text-[0.86rem] text-muted">
          {t("legal.updated", { date: formatCalendarDate(LEGAL_UPDATED, locale as AppLocale) })}
        </p>
        <p className="text-[1.02rem]">{content.intro}</p>
        {Object.entries(content.sections).map(([key, section]) => (
          <section key={key} id={key} className="mt-6">
            <h2 className="mb-1 text-[1.15rem]">{section.title}</h2>
            <Body text={section.body} />
          </section>
        ))}
        <p className="mt-8 border-t border-line pt-4 text-[0.9rem]">
          {t("legal.related")}: <Link href={other.href}>{other.label}</Link> ·{" "}
          <Link href="/delete-account">{t("account.deleteTitle")}</Link>
        </p>
      </article>
    </section>
  );
}
