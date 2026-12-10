// The "your course is approved" email, in both languages: the reader's own
// language first, then the other one. Pure function, so it is unit-tested.

export type ApprovalEmailInput = {
  fullName: string;
  locale: "am" | "en";
  courseTitleAm: string;
  courseTitleEn: string;
  courseUrlAm: string;
  courseUrlEn: string;
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type Part = { greeting: string; body: string; button: string; url: string; title: string; closing: string };

function parts(input: ApprovalEmailInput): { am: Part; en: Part } {
  const name = input.fullName.trim();
  const titleAm = input.courseTitleAm || input.courseTitleEn;
  const titleEn = input.courseTitleEn || input.courseTitleAm;
  return {
    am: {
      greeting: name ? `ሰላም ${name}፣` : "ሰላም፣",
      body: "ለሚከተለው ኮርስ ያቀረቡት ጥያቄ ተፈቅዷል። አሁን ትምህርቶቹን መከታተል ይችላሉ።",
      title: titleAm,
      button: "ኮርሱን ይክፈቱ",
      url: input.courseUrlAm,
      closing: "ቤተ ዶኪማስ",
    },
    en: {
      greeting: name ? `Hello ${name},` : "Hello,",
      body: "Your request for the following course has been approved. You can start the lessons now.",
      title: titleEn,
      button: "Open the course",
      url: input.courseUrlEn,
      closing: "Bete Dokimas",
    },
  };
}

export function approvalEmail(input: ApprovalEmailInput): { subject: string; html: string; text: string } {
  const { am, en } = parts(input);
  const order = input.locale === "en" ? [en, am] : [am, en];

  const subject =
    input.locale === "en" ? "Your course is approved · ኮርስዎ ተፈቅዷል" : "ኮርስዎ ተፈቅዷል · Your course is approved";

  const block = (p: Part) => `
    <p style="margin:0 0 12px">${escapeHtml(p.greeting)}</p>
    <p style="margin:0 0 12px">${escapeHtml(p.body)}</p>
    <p style="margin:0 0 18px;font-weight:700;color:#20283B">${escapeHtml(p.title)}</p>
    <p style="margin:0 0 24px"><a href="${escapeHtml(p.url)}" style="display:inline-block;background:#C3B59B;color:#20283B;padding:11px 22px;border-radius:999px;text-decoration:none;font-weight:600">${escapeHtml(p.button)}</a></p>
    <p style="margin:0;color:#6b5e57">${escapeHtml(p.closing)}</p>`;

  const html = `<!DOCTYPE html>
<html><body style="margin:0;background:#FBF8F2;font-family:'Noto Sans Ethiopic','Poppins',Arial,sans-serif;color:#4a3b35;line-height:1.6">
  <div style="max-width:520px;margin:0 auto;padding:28px 20px">
    <div style="background:#ffffff;border:1px solid #e8e0d2;border-radius:16px;padding:26px">
      ${block(order[0])}
      <hr style="border:none;border-top:1px solid #e8e0d2;margin:24px 0">
      ${block(order[1])}
    </div>
  </div>
</body></html>`;

  const textBlock = (p: Part) => `${p.greeting}\n\n${p.body}\n\n${p.title}\n${p.url}\n\n${p.closing}`;
  const text = `${textBlock(order[0])}\n\n----\n\n${textBlock(order[1])}\n`;

  return { subject, html, text };
}
