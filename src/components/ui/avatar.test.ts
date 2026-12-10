import { describe, expect, it } from "vitest";
import { initials } from "./Avatar";

describe("avatar initials", () => {
  it("take two letters of Latin names and one of Amharic names", () => {
    expect(initials("Samuel Teshome")).toBe("ST");
    expect(initials("ሳሙኤል ተሾመ")).toBe("ሳ");
  });

  it("skip titles, brackets and punctuation", () => {
    expect(initials("Kesis Yonas Alemu")).toBe("YA");
    expect(initials("(ናሙና) መምህር ሀ")).toBe("ሀ");
    expect(initials("(Sample) Teacher A")).toBe("TA");
    expect(initials("— Dawit")).toBe("D");
  });

  it("fall back to a question mark", () => {
    expect(initials("")).toBe("?");
    expect(initials("(Sample)")).toBe("?");
  });
});
