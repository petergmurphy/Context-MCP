import { describe, expect, it } from "vitest";

import { EditHistoryStore } from "../src/context/editHistory";
import { buildPreparedRequest } from "../src/context/requestBuilder";

describe("buildPreparedRequest", () => {
  it("uses the previous document snapshot for the original window and includes recent changes", () => {
    const history = new EditHistoryStore();
    const uri = "file:///tmp/example.ts";
    const filePath = "/tmp/example.ts";
    const before = ["const total = 1;", "return total;"].join("\n");
    const after = ["const total = 10;", "return total;"].join("\n");

    history.seedDocument(uri, before);
    history.recordChange(uri, filePath, before, after, 123);

    const prepared = buildPreparedRequest({
      uri,
      filePath,
      currentText: after,
      cursorLine: 0,
      cursorCharacter: 15,
      history,
      radius: 1,
      maxRecentChanges: 5,
      maxNewTokens: 64,
      timeoutMs: 500,
    });

    expect(prepared.promptContext.originalWindowText).toBe(before);
    expect(prepared.promptContext.currentWindow.text).toBe(after);
    expect(prepared.promptContext.recentChanges).toHaveLength(1);
    expect(prepared.backendRequest.prompt).toContain("<|file_sep|>/tmp/example.ts.diff");
    expect(prepared.backendRequest.maxNewTokens).toBe(64);
    expect(prepared.backendRequest.timeoutMs).toBe(500);
  });
});
