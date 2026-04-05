import { RecentChange } from "../types";

function splitLines(text: string): string[] {
  return text.split("\n");
}

export function summarizeChange(
  filePath: string,
  beforeText: string,
  afterText: string,
  timestamp = Date.now(),
  contextRadius = 2,
): RecentChange | undefined {
  if (beforeText === afterText) {
    return undefined;
  }

  const beforeLines = splitLines(beforeText);
  const afterLines = splitLines(afterText);

  let prefix = 0;
  while (
    prefix < beforeLines.length &&
    prefix < afterLines.length &&
    beforeLines[prefix] === afterLines[prefix]
  ) {
    prefix += 1;
  }

  let beforeSuffix = beforeLines.length - 1;
  let afterSuffix = afterLines.length - 1;
  while (
    beforeSuffix >= prefix &&
    afterSuffix >= prefix &&
    beforeLines[beforeSuffix] === afterLines[afterSuffix]
  ) {
    beforeSuffix -= 1;
    afterSuffix -= 1;
  }

  const startLine = Math.max(0, prefix - contextRadius);
  const endLineExclusive =
    Math.max(beforeSuffix + 1, afterSuffix + 1) + contextRadius + 1;

  return {
    filePath,
    before: beforeLines.slice(startLine, Math.min(beforeLines.length, endLineExclusive)).join("\n"),
    after: afterLines.slice(startLine, Math.min(afterLines.length, endLineExclusive)).join("\n"),
    timestamp,
  };
}

export class EditHistoryStore {
  private readonly changes: RecentChange[] = [];

  private readonly currentTextByUri = new Map<string, string>();

  private readonly previousTextByUri = new Map<string, string>();

  constructor(private readonly maxEntries = 100) {}

  seedDocument(uri: string, text: string): void {
    if (!this.currentTextByUri.has(uri)) {
      this.currentTextByUri.set(uri, text);
    }
  }

  getCurrentText(uri: string): string | undefined {
    return this.currentTextByUri.get(uri);
  }

  getPreviousText(uri: string): string | undefined {
    return this.previousTextByUri.get(uri);
  }

  recordSnapshot(uri: string, currentText: string): void {
    const previous = this.currentTextByUri.get(uri);
    if (previous !== undefined) {
      this.previousTextByUri.set(uri, previous);
    }
    this.currentTextByUri.set(uri, currentText);
  }

  recordChange(uri: string, filePath: string, beforeText: string, afterText: string, timestamp = Date.now()): void {
    const summary = summarizeChange(filePath, beforeText, afterText, timestamp);
    this.previousTextByUri.set(uri, beforeText);
    this.currentTextByUri.set(uri, afterText);

    if (!summary) {
      return;
    }

    this.changes.unshift(summary);
    if (this.changes.length > this.maxEntries) {
      this.changes.length = this.maxEntries;
    }
  }

  getRecentChanges(limit: number, filePath?: string): RecentChange[] {
    return this.changes
      .filter((change) => !filePath || change.filePath === filePath)
      .slice(0, limit);
  }
}
