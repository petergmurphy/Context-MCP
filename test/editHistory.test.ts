import { describe, expect, it } from "vitest";

import { EditHistoryStore, summarizeChange } from "../src/context/editHistory";

describe("summarizeChange", () => {
  it("returns undefined for unchanged text", () => {
    expect(summarizeChange("file.ts", "same", "same")).toBeUndefined();
  });

  it("captures a compact before/after region", () => {
    const summary = summarizeChange(
      "src/example.ts",
      ["a", "b", "c", "d", "e"].join("\n"),
      ["a", "b", "changed", "d", "e"].join("\n"),
      123,
      1,
    );

    expect(summary).toEqual({
      filePath: "src/example.ts",
      before: ["b", "c", "d", "e"].join("\n"),
      after: ["b", "changed", "d", "e"].join("\n"),
      timestamp: 123,
    });
  });
});

describe("EditHistoryStore", () => {
  it("tracks previous and current document text", () => {
    const store = new EditHistoryStore();
    store.seedDocument("file:///tmp/example.ts", "one");
    store.recordChange("file:///tmp/example.ts", "/tmp/example.ts", "one", "two", 1);

    expect(store.getPreviousText("file:///tmp/example.ts")).toBe("one");
    expect(store.getCurrentText("file:///tmp/example.ts")).toBe("two");
  });

  it("returns most recent changes first", () => {
    const store = new EditHistoryStore();
    store.recordChange("1", "/tmp/example.ts", "a", "b", 1);
    store.recordChange("2", "/tmp/example.ts", "b", "c", 2);

    expect(store.getRecentChanges(2, "/tmp/example.ts").map((change) => change.after)).toEqual(["c", "b"]);
  });
});
