"use client";

import { ErrorView } from "@/components/layout/ErrorView";

// A failed page inside the signed-in area: the header and footer stay.
export default function AppError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorView {...props} />;
}
