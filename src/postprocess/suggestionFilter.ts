import { ExtractedWindow, SuggestionDecision } from "../types";
import { computeWindowEdit } from "./alignRewrite";

export interface SuggestionFilterOptions {
  cursorLine: number;
  cursorCharacter: number;
  maxChangedCharacters: number;
  stopStrings: string[];
}

export function normalizeGeneratedText(rawOutput: string, stopStrings: string[]): string {
  let normalized = rawOutput.replace(/\r\n/g, "\n");
  for (const stopString of stopStrings) {
    const stopIndex = normalized.indexOf(stopString);
    if (stopIndex >= 0) {
      normalized = normalized.slice(0, stopIndex);
    }
  }
  return normalized.trimEnd();
}

export function prepareInlineSuggestion(
  window: ExtractedWindow,
  rawOutput: string,
  options: SuggestionFilterOptions,
): SuggestionDecision {
  const normalizedOutput = normalizeGeneratedText(rawOutput, options.stopStrings);
  if (!normalizedOutput) {
    return {
      normalizedOutput,
      reason: "Model returned an empty rewrite.",
    };
  }

  const edit = computeWindowEdit(window, normalizedOutput);
  if (!edit) {
    return {
      normalizedOutput,
      reason: "Model output matched the current window.",
    };
  }

  const changedCharacters = edit.replacedLength + edit.replacementText.length;
  if (changedCharacters > options.maxChangedCharacters) {
    return {
      normalizedOutput,
      reason: "Suggestion rewrote too much text.",
    };
  }

  if (edit.startLine < options.cursorLine) {
    return {
      normalizedOutput,
      reason: "Inline completion cannot render edits above the cursor.",
    };
  }

  if (edit.startLine === options.cursorLine && edit.startCharacter < options.cursorCharacter) {
    return {
      normalizedOutput,
      reason: "Inline completion cannot replace text before the cursor on the same line.",
    };
  }

  return {
    edit,
    normalizedOutput,
  };
}
