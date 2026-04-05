import * as vscode from "vscode";

import { NextEditBackend } from "./backend/backendInterface";
import { EditHistoryStore } from "./context/editHistory";
import { buildPreparedRequest } from "./context/requestBuilder";
import { prepareInlineSuggestion } from "./postprocess/suggestionFilter";
import { ExtensionConfig } from "./types";

interface DebugSnapshot {
  documentPath: string;
  requestedAt: string;
  prompt?: string;
  rawOutput?: string;
  normalizedOutput?: string;
  rejectionReason?: string;
  latencyMs?: number;
}

function delayWithCancellation(ms: number, token: vscode.CancellationToken): Promise<void> {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      subscription.dispose();
      resolve();
    }, ms);
    const subscription = token.onCancellationRequested(() => {
      clearTimeout(timeout);
      subscription.dispose();
      resolve();
    });
  });
}

export class LocalNextEditInlineCompletionProvider implements vscode.InlineCompletionItemProvider {
  private lastDebugSnapshot?: DebugSnapshot;

  constructor(
    private readonly getConfig: () => ExtensionConfig,
    private readonly getBackend: () => NextEditBackend,
    private readonly history: EditHistoryStore,
    private readonly outputChannel: vscode.OutputChannel,
  ) {}

  getLastDebugSnapshot(): DebugSnapshot | undefined {
    return this.lastDebugSnapshot;
  }

  async provideInlineCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position,
    _context: vscode.InlineCompletionContext,
    token: vscode.CancellationToken,
  ): Promise<vscode.InlineCompletionItem[] | vscode.InlineCompletionList> {
    const config = this.getConfig();
    if (!config.enabled || document.uri.scheme !== "file") {
      return [];
    }

    if (config.debounceMs > 0) {
      await delayWithCancellation(config.debounceMs, token);
    }

    if (token.isCancellationRequested) {
      return [];
    }

    const documentVersion = document.version;
    const currentText = document.getText();
    const prepared = buildPreparedRequest({
      uri: document.uri.toString(),
      filePath: document.fileName,
      currentText,
      cursorLine: position.line,
      cursorCharacter: position.character,
      history: this.history,
      radius: config.windowRadius,
      maxRecentChanges: config.maxRecentChanges,
      maxNewTokens: config.maxNewTokens,
      timeoutMs: config.requestTimeoutMs,
    });
    const backend = this.getBackend();

    try {
      await backend.start();
    } catch (error) {
      this.captureDebugSnapshot(document.fileName, prepared.backendRequest.prompt, undefined, undefined, String(error));
      return [];
    }

    let response;
    try {
      response = await backend.rewriteWindow(prepared.backendRequest);
    } catch (error) {
      this.captureDebugSnapshot(document.fileName, prepared.backendRequest.prompt, undefined, undefined, String(error));
      return [];
    }

    if (token.isCancellationRequested || document.version !== documentVersion) {
      return [];
    }

    const decision = prepareInlineSuggestion(prepared.promptContext.currentWindow, response.updatedWindowText, {
      cursorLine: position.line,
      cursorCharacter: position.character,
      maxChangedCharacters: config.maxChangedCharacters,
      stopStrings: prepared.backendRequest.stopStrings,
    });

    this.captureDebugSnapshot(
      document.fileName,
      prepared.backendRequest.prompt,
      response.rawOutput,
      decision.normalizedOutput,
      decision.reason,
      response.latencyMs,
    );

    if (!decision.edit) {
      return [];
    }

    const range = new vscode.Range(
      decision.edit.startLine,
      decision.edit.startCharacter,
      decision.edit.endLine,
      decision.edit.endCharacter,
    );
    return [new vscode.InlineCompletionItem(decision.edit.replacementText, range)];
  }

  private captureDebugSnapshot(
    documentPath: string,
    prompt?: string,
    rawOutput?: string,
    normalizedOutput?: string,
    rejectionReason?: string,
    latencyMs?: number,
  ): void {
    this.lastDebugSnapshot = {
      documentPath,
      requestedAt: new Date().toISOString(),
      prompt,
      rawOutput,
      normalizedOutput,
      rejectionReason,
      latencyMs,
    };

    if (!this.getConfig().debug) {
      return;
    }

    this.outputChannel.appendLine(
      JSON.stringify(
        {
          documentPath,
          latencyMs,
          rejectionReason,
        },
        undefined,
        2,
      ),
    );
  }
}
