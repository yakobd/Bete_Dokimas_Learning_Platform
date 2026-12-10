import { getTranslations } from "next-intl/server";

// Shown at once while a signed-in page loads (slow mobile networks): the
// header stays, and a quiet spinner says something is happening.
export default async function AppLoading() {
  const t = await getTranslations("common");
  return (
    <div role="status" className="flex flex-col items-center gap-3 px-[18px] py-[70px] text-muted">
      <span
        aria-hidden="true"
        className="h-9 w-9 animate-spin rounded-full border-[3px] border-gold-tint border-t-gold-deep motion-reduce:animate-none"
      />
      <span className="text-[0.92rem]">{t("loading")}</span>
    </div>
  );
}
