import { describe, expect, it } from "vitest";
import { approvalEmail, escapeHtml } from "./approval";

const base = {
  fullName: "Samuel Teshome",
  locale: "am" as const,
  courseTitleAm: "ጋብቻ",
  courseTitleEn: "Marriage",
  courseUrlAm: "https://learn.example/am/courses/marriage",
  courseUrlEn: "https://learn.example/en/courses/marriage",
};

describe("approvalEmail", () => {
  it("puts the reader's language first", () => {
    const am = approvalEmail(base);
    expect(am.subject.startsWith("ኮርስዎ ተፈቅዷል")).toBe(true);
    expect(am.text.indexOf("ሰላም")).toBeLessThan(am.text.indexOf("Hello"));
    const en = approvalEmail({ ...base, locale: "en" });
    expect(en.subject.startsWith("Your course is approved")).toBe(true);
    expect(en.text.indexOf("Hello")).toBeLessThan(en.text.indexOf("ሰላም"));
  });

  it("contains both course links and titles", () => {
    const { html, text } = approvalEmail(base);
    for (const part of [base.courseUrlAm, base.courseUrlEn, "ጋብቻ", "Marriage"]) {
      expect(html).toContain(part);
      expect(text).toContain(part);
    }
  });

  it("escapes names and titles in the HTML", () => {
    const { html } = approvalEmail({ ...base, fullName: '<script>alert("x")</script>', courseTitleEn: "A & B" });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("A &amp; B");
  });

  it("uses the other title when one language is empty", () => {
    const { text } = approvalEmail({ ...base, courseTitleEn: "" });
    expect(text.split("ጋብቻ").length - 1).toBe(2);
  });

  it("greets without a name", () => {
    expect(approvalEmail({ ...base, fullName: " " }).text).toContain("ሰላም፣");
  });
});

describe("escapeHtml", () => {
  it("escapes the five special characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});
