import { describe, expect, it } from "vitest";

import { absoluteToWindowOffset, extractWindowFromText } from "../src/context/windowExtractor";

describe("extractWindowFromText", () => {
  it("extracts a fixed radius window around the cursor", () => {
    const text = Array.from({ length: 8 }, (_, index) => `line-${index}`).join("\n");

    const window = extractWindowFromText(text, "/tmp/example.ts", 4, 3, 2);

    expect(window.startLine).toBe(2);
    expect(window.endLine).toBe(6);
    expect(window.text).toBe(["line-2", "line-3", "line-4", "line-5", "line-6"].join("\n"));
  });

  it("clamps the cursor when the requested line is out of range", () => {
    const window = extractWindowFromText("a\nb", "/tmp/example.ts", 99, 5, 10);

    expect(window.cursorLine).toBe(1);
    expect(window.startLine).toBe(0);
    expect(window.endLine).toBe(1);
  });
});

describe("absoluteToWindowOffset", () => {
  it("maps the cursor to a character offset inside the extracted window", () => {
    const window = extractWindowFromText("zero\none\ntwo", "/tmp/example.ts", 1, 2, 1);

    expect(absoluteToWindowOffset(window)).toBe(7);
  });
});
