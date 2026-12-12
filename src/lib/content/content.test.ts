import { describe, expect, it } from "vitest";
import { contentErrorKey } from "./errors";
import { localized } from "./text";
import {
  exerciseProblem,
  formatBytes,
  formatDuration,
  isValidSlug,
  linesToList,
  parseDuration,
  safeFileName,
  slugify,
  storagePath,
  uploadProblem,
  MEDIA_MAX_BYTES,
  MEDIA_TYPES,
} from "./validation";

describe("slugs", () => {
  it("are made from English titles", () => {
    expect(slugify("Before the Wedding!")).toBe("before-the-wedding");
    expect(slugify("  Kesis Yonas — Marriage 101 ")).toBe("kesis-yonas-marriage-101");
    expect(slugify("Café")).toBe("cafe");
    expect(slugify("ጋብቻ")).toBe("");
  });

  it("are cut to 60 characters without a trailing hyphen", () => {
    const slug = slugify("word ".repeat(30));
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith("-")).toBe(false);
  });

  it("are checked like the database does", () => {
    expect(isValidSlug("pre-marriage")).toBe(true);
    expect(isValidSlug("a1")).toBe(true);
    expect(isValidSlug("")).toBe(false);
    expect(isValidSlug("Pre-Marriage")).toBe(false);
    expect(isValidSlug("double--hyphen")).toBe(false);
    expect(isValidSlug("-start")).toBe(false);
    expect(isValidSlug("x".repeat(61))).toBe(false);
  });
});

describe("durations", () => {
  it("format as m:ss or h:mm:ss", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(930)).toBe("15:30");
    expect(formatDuration(3723)).toBe("1:02:03");
    expect(formatDuration(59.6)).toBe("1:00");
  });

  it("parse mm:ss, h:mm:ss and plain minutes", () => {
    expect(parseDuration("15:30")).toBe(930);
    expect(parseDuration(" 1:02:03 ")).toBe(3723);
    expect(parseDuration("15")).toBe(900);
    expect(parseDuration("90:00")).toBe(5400);
  });

  it("reject anything else", () => {
    for (const bad of ["", "15:60", "1:60:00", "abc", "1:2:3:4", "-5", "1.5", ":30"]) {
      expect(parseDuration(bad), bad).toBeNull();
    }
  });

  it("round-trip", () => {
    for (const s of [0, 5, 930, 3599, 3600, 7322]) expect(parseDuration(formatDuration(s))).toBe(s);
  });
});

describe("lists", () => {
  it("take one point per line and drop blanks", () => {
    expect(linesToList("  one \n\n two\r\nthree  \n")).toEqual(["one", "two", "three"]);
  });
});

describe("exercises", () => {
  const ok = {
    question_am: "ጥያቄ",
    question_en: "Question",
    options: [
      { am: "አዎ", en: "Yes" },
      { am: "አይ", en: "No" },
    ],
    correct_index: 1,
  };

  it("accept a complete exercise", () => {
    expect(exerciseProblem(ok)).toBeNull();
  });

  it("need both question texts", () => {
    expect(exerciseProblem({ ...ok, question_en: " " })).toBe("question");
  });

  it("need 2 to 6 options, each in both languages", () => {
    expect(exerciseProblem({ ...ok, options: [ok.options[0]] })).toBe("optionCount");
    expect(exerciseProblem({ ...ok, options: Array(7).fill(ok.options[0]) })).toBe("optionCount");
    expect(exerciseProblem({ ...ok, options: [ok.options[0], { am: "ሀ", en: "" }] })).toBe("optionText");
  });

  it("need an answer that is one of the options", () => {
    expect(exerciseProblem({ ...ok, correct_index: null })).toBe("answer");
    expect(exerciseProblem({ ...ok, correct_index: 2 })).toBe("answer");
  });
});

describe("uploads", () => {
  it("check type and size", () => {
    expect(uploadProblem({ type: "image/webp", size: 1000 }, MEDIA_TYPES, MEDIA_MAX_BYTES)).toBeNull();
    expect(uploadProblem({ type: "image/gif", size: 1000 }, MEDIA_TYPES, MEDIA_MAX_BYTES)).toBe("fileType");
    expect(uploadProblem({ type: "image/png", size: MEDIA_MAX_BYTES + 1 }, MEDIA_TYPES, MEDIA_MAX_BYTES)).toBe("fileSize");
  });

  it("make safe storage names and keep the extension", () => {
    expect(safeFileName("Lesson 1 notes.PDF")).toBe("Lesson-1-notes.pdf");
    expect(safeFileName("ማስታወሻ.pdf")).toBe("file.pdf");
    expect(safeFileName("../../etc/passwd")).toBe("passwd");
    expect(safeFileName("C:\\Users\\a\\notes.pdf")).toBe("notes.pdf");
    expect(safeFileName(".hidden")).toBe("hidden");
  });

  it("put files in the given folder with a unique prefix", () => {
    expect(storagePath("lesson-id", "a b.pdf", "abc123")).toBe("lesson-id/abc123-a-b.pdf");
    expect(storagePath("x", "a.pdf")).toMatch(/^x\/[0-9a-f]{10}-a\.pdf$/);
  });

  it("format sizes", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5 MB");
  });
});

describe("bilingual text", () => {
  it("uses the page language and falls back to the other", () => {
    expect(localized("am", "ሰላም", "Hello")).toBe("ሰላም");
    expect(localized("en", "ሰላም", "Hello")).toBe("Hello");
    expect(localized("en", "ሰላም", " ")).toBe("ሰላም");
    expect(localized("am", null, undefined)).toBe("");
  });
});

describe("content errors", () => {
  it("map database errors to messages", () => {
    expect(contentErrorKey({ code: "23505", message: "duplicate key" })).toBe("studio.errSlugTaken");
    expect(contentErrorKey({ code: "23503", message: "violates foreign key" })).toBe("studio.errInUse");
    expect(contentErrorKey({ code: "23514", message: 'violates check constraint "lesson_content_video_id_format"' })).toBe(
      "studio.errVideo",
    );
    expect(contentErrorKey({ code: "23514", message: 'violates check constraint "course_intro_videos_format"' })).toBe(
      "studio.errVideo",
    );
    expect(contentErrorKey({ code: "23514", message: 'violates check constraint "site_settings_video_format"' })).toBe(
      "studio.errVideo",
    );
    expect(contentErrorKey({ code: "23514", message: "video_is_lesson" })).toBe("studio.errVideoIsLesson");
    expect(contentErrorKey({ code: "23514", message: "video_is_intro" })).toBe("studio.errVideoIsIntro");
    expect(contentErrorKey({ code: "P0001", message: "answer_out_of_range" })).toBe("studio.errAnswer");
    expect(contentErrorKey({ code: "42501", message: "new row violates row-level security policy" })).toBe(
      "studio.errForbidden",
    );
    expect(contentErrorKey({ name: "TypeError", message: "Failed to fetch" })).toBe("common.errOffline");
    expect(contentErrorKey({ code: "XX000", message: "boom" })).toBe("common.errGeneric");
  });
});
