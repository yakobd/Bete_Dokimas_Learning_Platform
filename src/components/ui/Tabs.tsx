"use client";

import { useId, useState, type ReactNode } from "react";

export interface TabItem {
  id: string;
  label: ReactNode;
  count?: number;
  content: ReactNode;
}

/**
 * Horizontally scrollable tabs (lesson page, teacher dashboard).
 * Inside a CSS grid, give the grid explicit columns (e.g. `grid-cols-1`,
 * which is minmax(0, 1fr)) or the tab row widens the page on phones instead
 * of scrolling.
 */
export function Tabs({ items, initial }: { items: TabItem[]; initial?: string }) {
  const [active, setActive] = useState(initial ?? items[0]?.id);
  const baseId = useId();
  const current = items.find((item) => item.id === active) ?? items[0];

  return (
    <div>
      <div role="tablist" className="flex gap-0.5 overflow-x-auto border-b border-line [scrollbar-width:none]">
        {items.map((item) => {
          const on = item.id === current?.id;
          return (
            <button
              key={item.id}
              id={`${baseId}-tab-${item.id}`}
              role="tab"
              type="button"
              aria-selected={on}
              aria-controls={`${baseId}-panel-${item.id}`}
              onClick={() => setActive(item.id)}
              className={`flex items-center gap-1.5 whitespace-nowrap border-b-[2.5px] px-3.5 py-[11px] ${
                on ? "border-gold font-bold text-navy" : "border-transparent font-medium text-muted"
              }`}
            >
              {item.label}
              {item.count ? (
                <span className="rounded-full bg-gold-tint px-[7px] text-[0.7rem] text-navy">{item.count}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      {current ? (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${current.id}`}
          aria-labelledby={`${baseId}-tab-${current.id}`}
          className="px-0.5 py-[18px]"
        >
          {current.content}
        </div>
      ) : null}
    </div>
  );
}
