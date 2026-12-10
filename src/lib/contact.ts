// Bete Dokimas contact details (decision 22), used by the landing page, the
// footer and the legal pages. The social links are the main website's.

export const PHONE = "+251961008600";
export const PHONE_HREF = "tel:+251961008600";
export const WHATSAPP_HREF = "https://wa.me/251961008600";
export const WEBSITE = "betedokimas.com";
export const WEBSITE_HREF = "https://betedokimas.com";

export const SOCIAL_LINKS = [
  { key: "telegram", label: "Telegram", href: "https://t.me/betedokimaseotcweddings" },
  { key: "instagram", label: "Instagram", href: "https://www.instagram.com/bete_dokimas_wedding_planners" },
  { key: "tiktok", label: "TikTok", href: "https://www.tiktok.com/@betedokimaseotc_weddings" },
] as const;

export type SocialKey = (typeof SOCIAL_LINKS)[number]["key"] | "whatsapp";
