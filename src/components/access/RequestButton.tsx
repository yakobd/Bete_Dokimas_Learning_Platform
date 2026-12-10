"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { requestErrorKey, type RequestErrorKey } from "@/lib/access/status";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/**
 * Asks for a course. The database function creates a pending request for the
 * student and, if they are linked, for their partner; asking twice is harmless.
 */
export function RequestButton({
  courseId,
  hasPartner,
  size = "md",
  block = false,
}: {
  courseId: string;
  hasPartner: boolean;
  size?: "sm" | "md";
  block?: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RequestErrorKey | null>(null);

  async function onClick() {
    setBusy(true);
    setError(null);
    const { error: rpcError } = await createSupabaseBrowserClient().rpc("request_course", { p_course: courseId });
    setBusy(false);
    if (rpcError) {
      console.error(rpcError);
      setError(requestErrorKey(rpcError));
      return;
    }
    toast(t(hasPartner ? "toast.toastRequestedBoth" : "toast.toastRequested"));
    router.refresh();
  }

  return (
    <>
      <Button type="button" variant="gold" size={size} block={block} disabled={busy} onClick={onClick}>
        {busy ? t("common.pleaseWait") : t("course.requestAccess")}
      </Button>
      {error ? (
        <small role="alert" className="mt-1.5 block font-medium text-bad">
          {t(error)}
        </small>
      ) : null}
    </>
  );
}
