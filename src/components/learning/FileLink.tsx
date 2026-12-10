"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatBytes } from "@/lib/content/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/**
 * Opens a private file with a link that works for one minute. The new tab is
 * opened at the click itself (phones block tabs opened later), then pointed
 * at the link once it is ready. The database decides who may get the link.
 */
export function FileLink({
  bucket,
  path,
  name,
  size,
}: {
  bucket: "lesson-files" | "submissions";
  path: string;
  name: string;
  size?: number | null;
}) {
  const t = useTranslations();
  const [failed, setFailed] = useState(false);

  async function open() {
    setFailed(false);
    const tab = window.open("", "_blank");
    const { data, error } = await createSupabaseBrowserClient().storage.from(bucket).createSignedUrl(path, 60);
    if (error || !data) {
      tab?.close();
      setFailed(true);
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = data.signedUrl;
    } else {
      window.location.href = data.signedUrl;
    }
  }

  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        onClick={open}
        className="inline-flex max-w-full items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-left text-[0.9rem] text-navy hover:bg-gold-tint"
      >
        <Icon name="file" className="flex-none text-gold-deep" />
        <span className="min-w-0 break-all">{name}</span>
        {size ? <span className="flex-none text-[0.8rem] text-muted">{formatBytes(size)}</span> : null}
      </button>
      {failed ? <small className="mt-1 font-medium text-bad">{t("common.errGeneric")}</small> : null}
    </span>
  );
}
