import type { ReactNode } from "react";

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="mb-3.5 rounded-[14px] border-[1.5px] border-dashed border-line p-[22px] text-center text-muted">
      {children}
    </div>
  );
}
