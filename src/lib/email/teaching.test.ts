import { describe, expect, it } from "vitest";
import { replyEmail, reviewEmail } from "./teaching";

const base = {
  fullName: "Samuel Teshome",
  locale: "am" as const,
  staffName: "Memhir Dawit",
  lessonTitleAm: "መግባባት",
  lessonTitleEn: "Communication",
  lessonUrlAm: "https://learn.example/am/lessons/abc",
  lessonUrlEn: "https://learn.example/en/lessons/abc",
};

describe("reviewEmail", () => {
  it("puts the reader's language first", () => {
    const am = reviewEmail({ ...base, status: "accepted", feedback: null });
    expect(am.subject.startsWith("የቤት ሥራዎ ተገምግሟል")).toBe(true);
    expect(am.text.indexOf("ሰላም")).toBeLessThan(am.text.indexOf("Hello"));
    const en = reviewEmail({ ...base, locale: "en", status: "accepted", feedback: null });
    expect(en.subject.startsWith("Your assignment was reviewed")).toBe(true);
    expect(en.text.indexOf("Hello")).toBeLessThan(en.text.indexOf("ሰላም"));
  });

  it("says accepted or revision, with the teacher, lesson and both links", () => {
    const accepted = reviewEmail({ ...base, status: "accepted", feedback: null });
    expect(accepted.text).toContain("Memhir Dawit accepted your assignment.");
    const revision = reviewEmail({ ...base, status: "needs_revision", feedback: "Add an example" });
    expect(revision.text).toContain("asked for a revision");
    for (const part of [base.lessonUrlAm, base.lessonUrlEn, "መግባባት", "Communication", "Add an example"]) {
      expect(revision.html).toContain(part);
      expect(revision.text).toContain(part);
    }
  });

  it("leaves out the feedback box when there is no feedback", () => {
    const { html, text } = reviewEmail({ ...base, status: "accepted", feedback: "  " });
    expect(html).not.toContain("border-left:3px");
    expect(text).not.toContain("Feedback:");
  });

  it("escapes what teachers and students typed", () => {
    const { html } = reviewEmail({
      ...base,
      fullName: "<b>Sam</b>",
      staffName: "<script>x</script>",
      status: "needs_revision",
      feedback: '<img src=x onerror="alert(1)">',
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>Sam");
    expect(html).toContain("&lt;img");
  });
});

describe("replyEmail", () => {
  it("contains the reply, the teacher and the lesson link", () => {
    const { subject, html, text } = replyEmail({ ...base, locale: "en", reply: "Pray together daily." });
    expect(subject.startsWith("Your question was answered")).toBe(true);
    expect(text).toContain("Memhir Dawit replied to your question.");
    for (const part of ["Pray together daily.", base.lessonUrlEn, base.lessonUrlAm]) {
      expect(html).toContain(part);
      expect(text).toContain(part);
    }
  });

  it("falls back to a generic teacher name", () => {
    const { text } = replyEmail({ ...base, staffName: " ", reply: "Yes" });
    expect(text).toContain("Your teacher replied");
    expect(text).toContain("መምህሩ ለጥያቄዎ");
  });
});
