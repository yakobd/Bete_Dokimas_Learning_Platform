import type { SocialKey } from "@/lib/contact";

// Brand marks for the contact links (Telegram, Instagram and TikTok as on
// betedokimas.com, plus WhatsApp). Decorative: the link carries the label.
export function SocialIcon({ name, className = "h-5 w-5" }: { name: SocialKey; className?: string }) {
  switch (name) {
    case "telegram":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M21.05 2.927 2.556 10.34c-1.28.522-1.272 1.24-.234 1.557l4.71 1.47 1.79 5.52c.218.6.372.837.76.837.297 0 .428-.136.593-.298l1.68-1.63 3.5 2.585c.645.356 1.11.173 1.27-.598l2.3-10.83c.24-.996-.372-1.448-1.14-1.117ZM8.9 13.9l-.35 4.13-1.53-4.9 10.9-6.6c.3-.18.55.06.3.28l-9.32 7.09Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={className} aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M14 3c.4 2.2 1.9 3.7 4 4v3c-1.5 0-2.9-.5-4-1.3v5.8a5.5 5.5 0 1 1-5.5-5.5c.3 0 .6 0 .9.1v3.1a2.5 2.5 0 1 0 1.6 2.3V3h3Z" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2.2A9.7 9.7 0 0 0 3.6 16.8L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2Zm0 17.7c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2.9 2.4c.1.1 1.6 2.5 4 3.5 1.5.6 2 .7 2.8.6.4-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.2-.2Z" />
        </svg>
      );
  }
}
