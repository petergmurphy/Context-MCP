import { describe, expect, it } from "vitest";

import { buildNextEditPrompt, defaultStopStrings } from "../src/context/promptBuilder";
import { PromptContext } from "../src/types";

describe("buildNextEditPrompt", () => {
  it("serializes context files, diffs, and current file blocks", () => {
    const context: PromptContext = {
      documentPath: "src/example.ts",
      originalWindowText: "const value = 1;\nreturn value;",
      currentWindow: {
        filePath: "src/example.ts",
        startLine: 0,
        endLine: 1,
        cursorLine: 1,
        cursorCharacter: 6,
        text: "const value = 2;\nreturn value;",
      },
      recentChanges: [
        {
          filePath: "src/example.ts",
          before: "const value = 1;",
          after: "const value = 2;",
          timestamp: 1,
        },
      ],
      contextFiles: [
        {
          filePath: "src/lib.ts",
          content: "export const helper = 1;",
        },
      ],
    };

    expect(buildNextEditPrompt(context)).toBe(
      [
        "<|file_sep|>src/lib.ts",
        "export const helper = 1;",
        "<|file_sep|>src/example.ts.diff",
        "original:",
        "const value = 1;",
        "updated:",
        "const value = 2;",
        "<|file_sep|>original/src/example.ts",
        "const value = 1;",
        "return value;",
        "<|file_sep|>current/src/example.ts",
        "const value = 2;",
        "return value;",
        "<|file_sep|>updated/src/example.ts",
        "",
      ].join("\n"),
    );
  });
});

describe("defaultStopStrings", () => {
  it("returns prompt boundary stop strings", () => {
    expect(defaultStopStrings()).toEqual(["<|file_sep|>", "<|endoftext|>"]);
  });
});
