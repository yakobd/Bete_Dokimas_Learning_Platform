"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

/**
 * Shown when a page fails to load (a network drop, or a server error). The
 * details stay in the server log; people get a plain message, "Try again"
 * and a way home.
 */
export function ErrorView({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("common");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-[620px] px-[18px] py-[60px] text-center">
      <Icon name="cross" className="mx-auto mb-3 block h-[54px] w-[54px] text-gold-deep" />
      <h1 className="mb-2 text-[clamp(1.25rem,3vw,1.6rem)]">{t("errTitle")}</h1>
      <p className="text-muted">{t("errBody")}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2.5">
        <Button onClick={reset}>{t("tryAgain")}</Button>
        <ButtonLink href="/" variant="ghost">
          {t("backHome")}
        </ButtonLink>
      </div>
    </div>
  );
}
