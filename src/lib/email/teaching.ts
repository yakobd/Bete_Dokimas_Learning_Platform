// The emails a student gets when a teacher reviews their assignment or
// replies to their question, in both languages: the reader's own language
// first, then the other one. Pure functions, so they are unit-tested.

import { escapeHtml } from "./approval";

type Locale = "am" | "en";

export type StudentEmailBase = {
  fullName: string;
  locale: Locale;
  /** Who reviewed or replied (their name as stored with the review or reply). */
  staffName: string;
  lessonTitleAm: string;
  lessonTitleEn: string;
  lessonUrlAm: string;
  lessonUrlEn: string;
};

export type ReviewEmailInput = StudentEmailBase & { status: "accepted" | "needs_revision"; feedback: string | null };
export type ReplyEmailInput = StudentEmailBase & { reply: string };

type Part = {
  greeting: string;
  body: string;
  title: string;
  quoteLabel: string;
  quote: string;
  button: string;
  url: string;
  closing: string;
};

export type EmailMessage = { subject: string; html: string; text: string };

function base(input: StudentEmailBase) {
  const name = input.fullName.trim();
  const staff = input.staffName.trim();
  return {
    name,
    staffAm: staff || "መምህሩ",
    staffEn: staff || "Your teacher",
    titleAm: input.lessonTitleAm || input.lessonTitleEn,
    titleEn: input.lessonTitleEn || input.lessonTitleAm,
  };
}

function render(locale: Locale, subjectAm: string, subjectEn: string, am: Part, en: Part): EmailMessage {
  const order = locale === "en" ? [en, am] : [am, en];
  const subject = locale === "en" ? `${subjectEn} · ${subjectAm}` : `${subjectAm} · ${subjectEn}`;

  const block = (p: Part) => `
    <p style="margin:0 0 12px">${escapeHtml(p.greeting)}</p>
    <p style="margin:0 0 12px">${escapeHtml(p.body)}</p>
    <p style="margin:0 0 14px;font-weight:700;color:#20283B">${escapeHtml(p.title)}</p>${
      p.quote
        ? `
    <div style="margin:0 0 18px;padding:10px 14px;border-left:3px solid #C3B59B;background:#fff8f3">
      <div style="font-size:13px;font-weight:700;color:#20283B;margin-bottom:4px">${escapeHtml(p.quoteLabel)}</div>
      <div style="white-space:pre-line">${escapeHtml(p.quote)}</div>
    </div>`
        : ""
    }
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

  const textBlock = (p: Part) =>
    [p.greeting, "", p.body, "", p.title, ...(p.quote ? ["", `${p.quoteLabel}:`, p.quote] : []), "", p.url, "", p.closing].join("\n");
  const text = `${textBlock(order[0])}\n\n----\n\n${textBlock(order[1])}\n`;

  return { subject, html, text };
}

export function reviewEmail(input: ReviewEmailInput): EmailMessage {
  const b = base(input);
  const accepted = input.status === "accepted";
  const feedback = (input.feedback ?? "").trim();
  return render(
    input.locale,
    "የቤት ሥራዎ ተገምግሟል",
    "Your assignment was reviewed",
    {
      greeting: b.name ? `ሰላም ${b.name}፣` : "ሰላም፣",
      body: accepted
        ? `${b.staffAm} የቤት ሥራዎን ተቀብለዋል።`
        : `${b.staffAm} በቤት ሥራዎ ላይ ማስተካከያ ጠይቀዋል። እባክዎ አስተያየቱን አንብበው እንደገና ያስገቡ።`,
      title: b.titleAm,
      quoteLabel: "አስተያየት",
      quote: feedback,
      button: "ትምህርቱን ይክፈቱ",
      url: input.lessonUrlAm,
      closing: "ቤተ ዶኪማስ",
    },
    {
      greeting: b.name ? `Hello ${b.name},` : "Hello,",
      body: accepted
        ? `${b.staffEn} accepted your assignment.`
        : `${b.staffEn} asked for a revision of your assignment. Please read the feedback and submit it again.`,
      title: b.titleEn,
      quoteLabel: "Feedback",
      quote: feedback,
      button: "Open the lesson",
      url: input.lessonUrlEn,
      closing: "Bete Dokimas",
    },
  );
}

export function replyEmail(input: ReplyEmailInput): EmailMessage {
  const b = base(input);
  const reply = input.reply.trim();
  return render(
    input.locale,
    "ለጥያቄዎ መልስ ተሰጥቷል",
    "Your question was answered",
    {
      greeting: b.name ? `ሰላም ${b.name}፣` : "ሰላም፣",
      body: `${b.staffAm} ለጥያቄዎ መልስ ሰጥተዋል።`,
      title: b.titleAm,
      quoteLabel: "መልስ",
      quote: reply,
      button: "ትምህርቱን ይክፈቱ",
      url: input.lessonUrlAm,
      closing: "ቤተ ዶኪማስ",
    },
    {
      greeting: b.name ? `Hello ${b.name},` : "Hello,",
      body: `${b.staffEn} replied to your question.`,
      title: b.titleEn,
      quoteLabel: "Reply",
      quote: reply,
      button: "Open the lesson",
      url: input.lessonUrlEn,
      closing: "Bete Dokimas",
    },
  );
}
