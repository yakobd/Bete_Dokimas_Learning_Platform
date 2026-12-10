import "server-only";

// Sends one email through the Resend HTTP API, from the server only.
// RESEND_API_KEY lives in .env.local (and on the VPS from Phase 7); it never
// reaches the browser. Without a key nothing is sent and the caller says so.

export type SendResult = "sent" | "not_configured" | "failed";

const DEFAULT_FROM = "Bete Dokimas <noreply@betedokimas.com>";

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(message: { to: string; subject: string; html: string; text: string }): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return "not_configured";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || DEFAULT_FROM,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      // The body explains the problem (bad key, unverified domain); never log the key.
      console.error("Resend refused the email:", response.status, await response.text().catch(() => ""));
      return "failed";
    }
    return "sent";
  } catch (error) {
    console.error("Resend could not be reached:", error);
    return "failed";
  }
}
