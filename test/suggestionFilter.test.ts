import { describe, expect, it } from "vitest";

import { prepareInlineSuggestion } from "../src/postprocess/suggestionFilter";
import { ExtractedWindow } from "../src/types";

const baseWindow: ExtractedWindow = {
  filePath: "/tmp/example.ts",
  startLine: 10,
  endLine: 12,
  cursorLine: 11,
  cursorCharacter: 9,
  text: ["alpha", "const value = foo", "omega"].join("\n"),
};

describe("prepareInlineSuggestion", () => {
  it("returns an inline edit for a change at or after the cursor", () => {
    const decision = prepareInlineSuggestion(baseWindow, ["alpha", "const value = foo()", "omega"].join("\n"), {
      cursorLine: 11,
      cursorCharacter: 9,
      maxChangedCharacters: 200,
      stopStrings: ["<|file_sep|>"],
    });

    expect(decision.reason).toBeUndefined();
    expect(decision.edit).toMatchObject({
      startLine: 11,
      startCharacter: 17,
      endLine: 11,
      endCharacter: 17,
      replacementText: "()",
    });
  });

  it("rejects edits that start above the cursor", () => {
    const decision = prepareInlineSuggestion(baseWindow, ["ALPHA", "const value = foo", "omega"].join("\n"), {
      cursorLine: 11,
      cursorCharacter: 9,
      maxChangedCharacters: 200,
      stopStrings: [],
    });

    expect(decision.edit).toBeUndefined();
    expect(decision.reason).toContain("above the cursor");
  });

  it("strips stop strings before diffing", () => {
    const decision = prepareInlineSuggestion(
      baseWindow,
      ["alpha", "const value = foo()", "omega<|file_sep|>ignored"].join("\n"),
      {
        cursorLine: 11,
        cursorCharacter: 9,
        maxChangedCharacters: 200,
        stopStrings: ["<|file_sep|>"],
      },
    );

    expect(decision.normalizedOutput).toBe(["alpha", "const value = foo()", "omega"].join("\n"));
    expect(decision.edit?.replacementText).toBe("()");
  });
});
