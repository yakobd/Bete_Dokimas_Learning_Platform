import { describe, expect, it } from "vitest";
import { byPosition, coursePercent, lessonStates, nextLessonId, videoDone, watchedPercent } from "./outline";
import { submissionFolder, SUBMISSION_MAX_BYTES, SUBMISSION_TYPES } from "./submission";

const order = ["a", "b", "c", "d"];

describe("byPosition", () => {
  it("sorts by position, then creation time, then id", () => {
    const rows = [
      { id: "z", position: 1, created_at: "2026-01-01" },
      { id: "y", position: 0, created_at: "2026-01-02" },
      { id: "x", position: 0, created_at: "2026-01-02" },
      { id: "w", position: 0, created_at: "2026-01-01" },
    ];
    expect([...rows].sort(byPosition).map((r) => r.id)).toEqual(["w", "x", "y", "z"]);
  });
});

describe("lessonStates", () => {
  it("opens only the first lesson of a new sequential course", () => {
    expect(lessonStates(order, true, new Set())).toEqual({ a: "open", b: "locked", c: "locked", d: "locked" });
  });

  it("opens the lesson after a completed one", () => {
    expect(lessonStates(order, true, new Set(["a"]))).toEqual({ a: "done", b: "open", c: "locked", d: "locked" });
  });

  it("keeps completed lessons open even after an earlier gap", () => {
    // A lesson was added before "c" after the student completed it.
    expect(lessonStates(order, true, new Set(["a", "c"]))).toEqual({ a: "done", b: "open", c: "done", d: "open" });
  });

  it("opens everything in a course that is not sequential", () => {
    expect(lessonStates(order, false, new Set(["b"]))).toEqual({ a: "open", b: "done", c: "open", d: "open" });
  });

  it("never locks staff", () => {
    expect(Object.values(lessonStates(order, true, new Set(), true))).toEqual(["open", "open", "open", "open"]);
  });
});

describe("nextLessonId", () => {
  it("is the first open lesson that is not done", () => {
    expect(nextLessonId(order, lessonStates(order, true, new Set(["a", "b"])))).toBe("c");
  });

  it("is null when every lesson is done", () => {
    expect(nextLessonId(order, lessonStates(order, true, new Set(order)))).toBeNull();
  });
});

describe("percentages", () => {
  it("counts completed lessons", () => {
    expect(coursePercent(order, new Set(["a"]))).toBe(25);
    expect(coursePercent(["a", "b", "c"], new Set(["a"]))).toBe(33);
    expect(coursePercent([], new Set())).toBe(0);
  });

  it("caps the watched share at 100 and handles a missing length", () => {
    expect(watchedPercent(45, 100)).toBe(45);
    expect(watchedPercent(120, 100)).toBe(100);
    expect(watchedPercent(10, 0)).toBe(0);
  });

  it("treats 90% as watched, like the database", () => {
    expect(videoDone(89.9, 100)).toBe(false);
    expect(videoDone(90, 100)).toBe(true);
    expect(videoDone(0, 0)).toBe(false);
  });
});

describe("submission files", () => {
  it("uses the folder the database allows: course, user, lesson", () => {
    expect(submissionFolder("c", "u", "l")).toBe("c/u/l");
  });

  it("matches the bucket limits (10 MB, PDF, images, Word)", () => {
    expect(SUBMISSION_MAX_BYTES).toBe(10485760);
    expect(SUBMISSION_TYPES).toContain("application/pdf");
    expect(SUBMISSION_TYPES).toContain("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  });
});
