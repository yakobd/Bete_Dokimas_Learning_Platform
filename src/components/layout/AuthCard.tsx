import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";

// The narrow centred card used by register, login and password pages.
export function AuthCard({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <section className="px-[18px] py-10 md:py-14">
      <div className="mx-auto max-w-[520px]">
        <Card className="p-6 shadow-card md:p-7">
          <h1 className="mb-1.5 text-[1.6rem]">{title}</h1>
          {subtitle ? <p className="mb-5 text-muted">{subtitle}</p> : <div className="mb-4" />}
          {children}
        </Card>
      </div>
    </section>
  );
}
