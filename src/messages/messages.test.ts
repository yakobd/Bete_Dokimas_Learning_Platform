import { describe, expect, it } from "vitest";
import am from "./am.json";
import en from "./en.json";

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of leaves(value, path)) out.set(k, v);
  }
  return out;
}

const amLeaves = leaves(am);
const enLeaves = leaves(en);

// ICU placeholders such as {done} must match between the two languages.
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort();

describe("message files", () => {
  it("have exactly the same keys in Amharic and English", () => {
    expect([...amLeaves.keys()].sort()).toEqual([...enLeaves.keys()].sort());
  });

  it("have no empty strings", () => {
    for (const [key, value] of [...amLeaves, ...enLeaves]) {
      expect(value.trim(), key).not.toBe("");
    }
  });

  it("use the same placeholders in both languages", () => {
    for (const [key, amText] of amLeaves) {
      expect(placeholders(amText), key).toEqual(placeholders(enLeaves.get(key) ?? ""));
    }
  });

  it("contain Ge'ez script in every Amharic string except brand-neutral ones", () => {
    const ethiopic = /[ሀ-፿]/;
    for (const [key, value] of amLeaves) {
      expect(ethiopic.test(value), key).toBe(true);
    }
  });
});
