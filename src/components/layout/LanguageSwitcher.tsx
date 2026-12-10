"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";

// Shows the *other* language, as in the prototype: "EN" on Amharic pages,
// "አማ" on English pages. Keeps the person on the same page.
export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const next = locale === "am" ? "en" : "am";

  return (
    <button
      type="button"
      lang={next}
      disabled={pending}
      onClick={() => startTransition(() => router.replace(pathname, { locale: next }))}
      className="cursor-pointer rounded-full border-[1.5px] border-line bg-white px-3 py-[5px] text-[0.85rem] font-semibold text-navy disabled:opacity-60"
    >
      {/* Screen readers hear "Language: EN"; the visible text stays part of the name. */}
      <span className="sr-only" lang={locale}>
        {t("languageLabel")}:{" "}
      </span>
      {next === "en" ? "EN" : "አማ"}
    </button>
  );
}
