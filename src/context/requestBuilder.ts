import { buildNextEditPrompt, defaultStopStrings } from "./promptBuilder";
import { extractWindowFromText } from "./windowExtractor";
import { EditHistoryStore } from "./editHistory";
import { BackendRewriteRequest, PromptContext } from "../types";

export interface BuildRequestOptions {
  uri: string;
  filePath: string;
  currentText: string;
  cursorLine: number;
  cursorCharacter: number;
  history: EditHistoryStore;
  radius: number;
  maxRecentChanges: number;
  maxNewTokens: number;
  timeoutMs: number;
}

export interface PreparedRequest {
  promptContext: PromptContext;
  backendRequest: BackendRewriteRequest;
}

export function buildPreparedRequest(options: BuildRequestOptions): PreparedRequest {
  const previousText = options.history.getPreviousText(options.uri) ?? options.currentText;
  const currentWindow = extractWindowFromText(
    options.currentText,
    options.filePath,
    options.cursorLine,
    options.cursorCharacter,
    options.radius,
  );
  const originalWindow = extractWindowFromText(
    previousText,
    options.filePath,
    options.cursorLine,
    options.cursorCharacter,
    options.radius,
  );
  const promptContext: PromptContext = {
    documentPath: options.filePath,
    originalWindowText: originalWindow.text,
    currentWindow,
    recentChanges: options.history.getRecentChanges(options.maxRecentChanges, options.filePath),
    contextFiles: [],
  };

  return {
    promptContext,
    backendRequest: {
      prompt: buildNextEditPrompt(promptContext),
      maxNewTokens: options.maxNewTokens,
      stopStrings: defaultStopStrings(),
      timeoutMs: options.timeoutMs,
    },
  };
}
