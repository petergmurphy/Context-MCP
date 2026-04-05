import { describe, expect, it } from "vitest";

import { computeReplacementSpan, computeWindowEdit } from "../src/postprocess/alignRewrite";
import { extractWindowFromText } from "../src/context/windowExtractor";

describe("alignRewrite", () => {
  it("computes a minimal replacement span", () => {
    const span = computeReplacementSpan("const value = 1;", "const value = 10;");

    expect(span).toEqual({
      startOffset: 15,
      endOffset: 15,
      replacement: "0",
    });
  });

  it("maps replacement offsets back to document coordinates", () => {
    const text = ["alpha", "beta", "gamma", "delta"].join("\n");
    const window = extractWindowFromText(text, "demo.ts", 1, 2, 1);
    const updated = ["alpha", "beta!", "gamma"].join("\n");
    const edit = computeWindowEdit(window, updated);

    expect(edit).toEqual({
      startLine: 1,
      startCharacter: 4,
      endLine: 1,
      endCharacter: 4,
      replacementText: "!",
      replacedLength: 0,
    });
  });
});
