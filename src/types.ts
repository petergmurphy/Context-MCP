export interface RecentChange {
  filePath: string;
  before: string;
  after: string;
  timestamp: number;
}

export interface ContextFile {
  filePath: string;
  content: string;
}

export interface ExtractedWindow {
  filePath: string;
  startLine: number;
  endLine: number;
  cursorLine: number;
  cursorCharacter: number;
  text: string;
}

export interface PromptContext {
  documentPath: string;
  originalWindowText: string;
  currentWindow: ExtractedWindow;
  recentChanges: RecentChange[];
  contextFiles?: ContextFile[];
}

export interface BackendRewriteRequest {
  prompt: string;
  maxNewTokens: number;
  stopStrings: string[];
  timeoutMs: number;
}

export interface BackendRewriteResponse {
  updatedWindowText: string;
  rawOutput: string;
  latencyMs: number;
}

export interface WindowEdit {
  startLine: number;
  startCharacter: number;
  endLine: number;
  endCharacter: number;
  replacementText: string;
  replacedLength: number;
}

export interface SuggestionDecision {
  edit?: WindowEdit;
  normalizedOutput?: string;
  reason?: string;
}

export interface ExtensionConfig {
  enabled: boolean;
  modelPath: string;
  pythonPath: string;
  backendScript: string;
  device: "auto" | "cpu" | "cuda" | "mps";
  additionalArgs: string[];
  debounceMs: number;
  requestTimeoutMs: number;
  maxContextFiles: number;
  maxRecentChanges: number;
  maxNewTokens: number;
  windowRadius: number;
  maxChangedCharacters: number;
  debug: boolean;
}
