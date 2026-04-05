import path from "node:path";

import { ContextFile, PromptContext } from "../types";

function normalizePromptPath(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

function formatContextFile(file: ContextFile): string {
  return `<|file_sep|>${normalizePromptPath(file.filePath)}\n${file.content}`;
}

export function defaultStopStrings(): string[] {
  return ["<|file_sep|>", "<|endoftext|>"];
}

export function buildNextEditPrompt(context: PromptContext): string {
  const blocks: string[] = [];

  for (const file of context.contextFiles ?? []) {
    blocks.push(formatContextFile(file));
  }

  for (const change of context.recentChanges) {
    blocks.push(
      `<|file_sep|>${normalizePromptPath(change.filePath)}.diff\noriginal:\n${change.before}\nupdated:\n${change.after}`,
    );
  }

  const normalizedPath = normalizePromptPath(context.documentPath);
  blocks.push(`<|file_sep|>original/${normalizedPath}\n${context.originalWindowText}`);
  blocks.push(`<|file_sep|>current/${normalizedPath}\n${context.currentWindow.text}`);
  blocks.push(`<|file_sep|>updated/${normalizedPath}\n`);

  return blocks.join("\n");
}
