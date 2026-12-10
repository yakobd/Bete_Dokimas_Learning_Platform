"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { FormAlert } from "@/components/ui/FormAlert";
import { Icon } from "@/components/ui/Icon";
import { fieldClasses } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { rpcErrorKey, type ErrorMessageKey } from "@/lib/auth/errors";
import { normalizeInviteCode } from "@/lib/auth/validation";
import { formatCalendarDate } from "@/lib/formatDate";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type CoupleCardProps = {
  myName: string;
  partnerName: string | null;
  coupleId: string | null;
  inviteCode: string | null;
  weddingDate: string | null;
  /** Both partners' progress, rendered on the server (only when linked). */
  children?: ReactNode;
};

// The couple card from the prototype. Linking happens only through the
// database functions create_invite_code() and join_couple(), which enforce
// the rules (two members at most, single-use codes).
export function CoupleCard({ myName, partnerName, coupleId, inviteCode, weddingDate, children }: CoupleCardProps) {
  const t = useTranslations();
  const locale = useLocale() === "en" ? "en" : "am";
  const router = useRouter();
  const toast = useToast();
  const [code, setCode] = useState(inviteCode);
  const [busy, setBusy] = useState<"code" | "join" | "wedding" | null>(null);
  const [error, setError] = useState<ErrorMessageKey | "auth.errCode" | null>(null);
  const [copied, setCopied] = useState(false);
  const [editingDate, setEditingDate] = useState(false);

  const supabase = createSupabaseBrowserClient();

  async function createCode() {
    setBusy("code");
    setError(null);
    const { data, error: rpcError } = await supabase.rpc("create_invite_code");
    setBusy(null);
    if (rpcError || typeof data !== "string") {
      setError(rpcErrorKey(rpcError));
      return;
    }
    setCode(data);
    router.refresh();
  }

  function shareLink(value: string) {
    return `${window.location.origin}/${locale}/register?code=${encodeURIComponent(value)}`;
  }

  async function copyCode() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (for example on plain http on a phone): the code stays visible to copy by hand.
    }
  }

  async function shareCode() {
    if (!code) return;
    const text = t("couple.shareText", { code });
    const url = shareLink(code);
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
      } catch {
        // The person closed the share sheet.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Nothing more to do; the code is on screen.
    }
  }

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeInviteCode(String(new FormData(event.currentTarget).get("code") ?? ""));
    if (!normalized) {
      setError("auth.errCode");
      return;
    }
    setBusy("join");
    setError(null);
    const { error: rpcError } = await supabase.rpc("join_couple", { p_code: normalized });
    setBusy(null);
    if (rpcError) {
      setError(rpcErrorKey(rpcError));
      return;
    }
    toast(t("toast.toastLinked"));
    router.refresh();
  }

  async function saveWeddingDate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!coupleId) return;
    const value = String(new FormData(event.currentTarget).get("wedding") ?? "");
    setBusy("wedding");
    setError(null);
    const { error: updateError } = await supabase
      .from("couples")
      .update({ wedding_date: value || null })
      .eq("id", coupleId);
    setBusy(null);
    if (updateError) {
      setError("common.errGeneric");
      return;
    }
    setEditingDate(false);
    toast(t("couple.weddingSaved"));
    router.refresh();
  }

  return (
    <div className="rounded-card border border-line bg-[linear-gradient(160deg,#fff,var(--color-blush))] p-5">
      <h3 className="flex items-center gap-2">
        <Icon name="rings" className="h-5 w-5 text-gold-deep" />
        {t("dashboard.coupleTitle")}
      </h3>

      {error ? <FormAlert tone="error">{t(error)}</FormAlert> : null}

      {partnerName ? (
        <div className="mb-2.5 flex items-center gap-2.5">
          <span className="flex">
            <Avatar name={myName} />
            <Avatar name={partnerName} className="-ml-2 border-2 border-white" />
          </span>
          <b className="text-navy">
            {myName.split(" ")[0]} &amp; {partnerName.split(" ")[0]}
          </b>
        </div>
      ) : null}

      {coupleId ? (
        <div className="mb-3 text-[0.9rem]">
          {editingDate ? (
            <form onSubmit={saveWeddingDate} className="flex flex-wrap items-end gap-2">
              <label className="block flex-1 text-[0.85rem] font-semibold text-navy">
                {t("dashboard.weddingDate")}
                <input
                  type="date"
                  name="wedding"
                  defaultValue={weddingDate ?? ""}
                  className={`${fieldClasses} py-2`}
                />
              </label>
              <Button type="submit" size="sm" disabled={busy === "wedding"}>
                {t("common.save")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditingDate(false)}>
                {t("common.cancel")}
              </Button>
            </form>
          ) : weddingDate ? (
            <p className="m-0">
              <b>{t("dashboard.weddingDate")}:</b> {formatCalendarDate(weddingDate, locale)}{" "}
              <button
                type="button"
                onClick={() => setEditingDate(true)}
                className="cursor-pointer border-0 bg-transparent p-0 text-[0.85rem] font-semibold text-gold-text underline"
              >
                {t("common.change")}
              </button>
            </p>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setEditingDate(true)}>
              {t("couple.setWedding")}
            </Button>
          )}
        </div>
      ) : null}

      {partnerName ? children : null}

      {partnerName ? (
        <p className="mb-0 text-[0.8rem] text-muted">{t("couple.unlinkNote")}</p>
      ) : (
        <>
          <p className="text-[0.9rem] text-muted">{t("dashboard.partnerNone")}</p>
          {code ? (
            <>
              <div className="text-[0.85rem] font-semibold">{t("dashboard.inviteCode")}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-[10px] bg-gold-tint px-3 py-1.5 font-mono text-[1.1rem] font-bold tracking-[0.08em] text-navy">
                  {code}
                </span>
                <Button size="sm" variant="ghost" onClick={copyCode}>
                  {copied ? t("common.copied") : t("common.copy")}
                </Button>
                <Button size="sm" variant="gold" onClick={shareCode}>
                  {t("common.share")}
                </Button>
              </div>
              <p className="mt-2 text-[0.85rem] text-muted">{t("dashboard.inviteHint")}</p>
            </>
          ) : (
            <Button size="sm" variant="gold" onClick={createCode} disabled={busy === "code"}>
              {busy === "code" ? t("common.pleaseWait") : t("couple.getCode")}
            </Button>
          )}

          <div className="my-4 flex items-center gap-2 text-[0.8rem] text-muted">
            <span className="h-px flex-1 bg-line" />
            {t("common.or")}
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={join}>
            <label className="block text-[0.88rem] font-semibold text-navy">
              {t("couple.joinTitle")}
              <div className="mt-1.5 flex gap-2">
                <input
                  name="code"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={12}
                  placeholder="ABCD-EFGH"
                  className={`${fieldClasses} mt-0 min-w-0 flex-1 uppercase tracking-[0.08em]`}
                />
                <Button type="submit" size="sm" disabled={busy === "join"}>
                  {t("couple.joinBtn")}
                </Button>
              </div>
            </label>
          </form>
        </>
      )}
    </div>
  );
}
