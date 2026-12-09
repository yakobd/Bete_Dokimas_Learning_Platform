"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { OrderedTable, PublishableTable } from "@/lib/content/types";
import { mustChange, savePositions, useStudio } from "./useStudio";

/** On/off switch for the published flag. Every flip is logged by the database. */
export function PublishToggle({ table, id, published }: { table: PublishableTable; id: string; published: boolean }) {
  const { run, busy, error, t } = useStudio();

  return (
    <span className="inline-flex flex-col items-start">
      <label className="inline-flex cursor-pointer items-center gap-2 text-[0.85rem] font-semibold text-navy select-none">
        <input
          type="checkbox"
          role="switch"
          checked={published}
          disabled={busy}
          onChange={(event) => {
            const next = event.target.checked;
            void run(
              async (supabase) => {
                mustChange(await supabase.from(table).update({ published: next }).eq("id", id).select("id"));
              },
              { success: next ? "studio.toastPublished" : "studio.toastUnpublished" },
            );
          }}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-[22px] w-[38px] flex-none rounded-full bg-line transition-colors peer-checked:bg-ok peer-focus-visible:ring-[3px] peer-focus-visible:ring-gold/40 peer-disabled:opacity-50 after:absolute after:top-[3px] after:left-[3px] after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4"
        />
        {published ? t("common.published") : t("common.draft")}
      </label>
      {error ? <small className="mt-1 text-bad">{t(error)}</small> : null}
    </span>
  );
}

/** Up and down arrows that move one item within its list. */
export function MoveButtons({
  table,
  ids,
  positions,
  index,
  label,
}: {
  table: OrderedTable;
  /** The sibling ids, in their current order. */
  ids: string[];
  positions: Record<string, number>;
  index: number;
  /** The item's name, for screen readers. */
  label: string;
}) {
  const { run, busy, error, t } = useStudio();

  function move(delta: -1 | 1) {
    const order = [...ids];
    const target = index + delta;
    [order[index], order[target]] = [order[target], order[index]];
    void run((supabase) => savePositions(supabase, table, order, positions));
  }

  const arrow = "grid h-7 w-7 place-items-center rounded-full border border-line bg-white text-navy disabled:opacity-30";
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" className={arrow} disabled={busy || index === 0} onClick={() => move(-1)} aria-label={`${t("studio.moveUp")}: ${label}`}>
        <span aria-hidden="true">↑</span>
      </button>
      <button
        type="button"
        className={arrow}
        disabled={busy || index === ids.length - 1}
        onClick={() => move(1)}
        aria-label={`${t("studio.moveDown")}: ${label}`}
      >
        <span aria-hidden="true">↓</span>
      </button>
      {error ? <small className="text-bad">{t(error)}</small> : null}
    </span>
  );
}

/**
 * A delete button that asks once more before deleting. `warning` says what
 * else goes with it (for example the lessons of a phase).
 */
export function DeleteButton({
  label,
  warning,
  onDelete,
  size = "sm",
}: {
  label: string;
  warning?: ReactNode;
  onDelete: () => Promise<boolean>;
  size?: "sm" | "md";
}) {
  const { t } = useStudio();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!asking) {
    return (
      <Button variant="danger" size={size} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }

  return (
    <div role="alertdialog" aria-label={label} className="rounded-xl border border-[#e9c9c9] bg-bad-tint p-3 text-[0.88rem] text-bad">
      <p className="m-0 mb-2 font-semibold">{t("studio.confirmDelete")}</p>
      {warning ? <p className="m-0 mb-2">{warning}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="danger"
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const ok = await onDelete();
            setBusy(false);
            if (!ok) setAsking(false);
          }}
        >
          <Icon name="check" /> {t("studio.yesDelete")}
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => setAsking(false)}>
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}
