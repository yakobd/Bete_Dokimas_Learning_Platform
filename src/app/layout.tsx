import type { ReactNode } from "react";
import "./globals.css";

// The <html> element is rendered by src/app/[locale]/layout.tsx so its `lang`
// matches the page language. Routes outside [locale] (the /auth/ pages from
// Phase 1, and the root not-found page) render their own <html>.
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
