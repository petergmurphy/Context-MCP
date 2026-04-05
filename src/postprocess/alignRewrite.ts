import { ExtractedWindow, WindowEdit } from "../types";

export interface ReplacementSpan {
  startOffset: number;
  endOffset: number;
  replacement: string;
}

export function computeReplacementSpan(currentText: string, updatedText: string): ReplacementSpan | undefined {
  if (currentText === updatedText) {
    return undefined;
  }

  let prefix = 0;
  const maxPrefix = Math.min(currentText.length, updatedText.length);
  while (prefix < maxPrefix && currentText[prefix] === updatedText[prefix]) {
    prefix += 1;
  }

  let currentSuffix = currentText.length - 1;
  let updatedSuffix = updatedText.length - 1;
  while (
    currentSuffix >= prefix &&
    updatedSuffix >= prefix &&
    currentText[currentSuffix] === updatedText[updatedSuffix]
  ) {
    currentSuffix -= 1;
    updatedSuffix -= 1;
  }

  return {
    startOffset: prefix,
    endOffset: currentSuffix + 1,
    replacement: updatedText.slice(prefix, updatedSuffix + 1),
  };
}

export function offsetToLineCharacter(text: string, offset: number): { line: number; character: number } {
  const clampedOffset = Math.max(0, Math.min(offset, text.length));
  let line = 0;
  let character = 0;

  for (let index = 0; index < clampedOffset; index += 1) {
    if (text[index] === "\n") {
      line += 1;
      character = 0;
      continue;
    }
    character += 1;
  }

  return { line, character };
}

export function computeWindowEdit(window: ExtractedWindow, updatedText: string): WindowEdit | undefined {
  const span = computeReplacementSpan(window.text, updatedText);
  if (!span) {
    return undefined;
  }

  const start = offsetToLineCharacter(window.text, span.startOffset);
  const end = offsetToLineCharacter(window.text, span.endOffset);

  return {
    startLine: window.startLine + start.line,
    startCharacter: start.character,
    endLine: window.startLine + end.line,
    endCharacter: end.character,
    replacementText: span.replacement,
    replacedLength: span.endOffset - span.startOffset,
  };
}
