"use client";

import { ErrorView } from "@/components/layout/ErrorView";

// The landing page, or the signed-in area's layout, failed to load.
export default function LocaleError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main>
      <ErrorView {...props} />
    </main>
  );
}
