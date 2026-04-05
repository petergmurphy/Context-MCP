import * as vscode from "vscode";

import { BackendRewriteRequest, BackendRewriteResponse, ExtensionConfig } from "../types";
import { NextEditBackend } from "./backendInterface";
import { JsonLineProcessManager } from "./processManager";

interface BackendResultPayload {
  text: string;
  raw_text?: string;
  latency_ms?: number;
}

export class PythonNextEditBackend implements NextEditBackend {
  private readonly processManager: JsonLineProcessManager;

  constructor(
    private readonly config: ExtensionConfig,
    outputChannel: vscode.OutputChannel,
  ) {
    const args = [
      this.config.backendScript,
      "--model",
      this.config.modelPath,
      "--device",
      this.config.device,
      ...this.config.additionalArgs,
    ];

    this.processManager = new JsonLineProcessManager(outputChannel, this.config.pythonPath, args);
  }

  isRunning(): boolean {
    return this.processManager.isRunning();
  }

  async start(): Promise<void> {
    if (!this.config.modelPath) {
      throw new Error("localNextEdit.modelPath must be set before starting the backend.");
    }
    await this.processManager.start();
  }

  async stop(): Promise<void> {
    await this.processManager.stop();
  }

  async rewriteWindow(request: BackendRewriteRequest): Promise<BackendRewriteResponse> {
    const startedAt = Date.now();
    const result = (await this.processManager.request(
      "rewrite_window",
      {
        prompt: request.prompt,
        max_new_tokens: request.maxNewTokens,
        stop_strings: request.stopStrings,
      },
      request.timeoutMs,
    )) as BackendResultPayload;

    return {
      updatedWindowText: result.text,
      rawOutput: result.raw_text ?? result.text,
      latencyMs: result.latency_ms ?? Date.now() - startedAt,
    };
  }
}
