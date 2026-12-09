import { notFound } from "next/navigation";

// Any unknown path under /am or /en shows the translated not-found page.
export default function CatchAll() {
  notFound();
}
