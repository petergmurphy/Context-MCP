import { ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import readline from "node:readline";
import { randomUUID } from "node:crypto";

import * as vscode from "vscode";

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
  timeout: NodeJS.Timeout;
}

interface ProcessResponse {
  id: string;
  result?: unknown;
  error?: string;
}

export class JsonLineProcessManager {
  private childProcess?: ChildProcessWithoutNullStreams;

  private stdoutReader?: readline.Interface;

  private readonly pending = new Map<string, PendingRequest>();

  constructor(
    private readonly outputChannel: vscode.OutputChannel,
    private readonly command: string,
    private readonly args: string[],
  ) {}

  isRunning(): boolean {
    return this.childProcess !== undefined && this.childProcess.exitCode === null;
  }

  async start(): Promise<void> {
    if (this.isRunning()) {
      return;
    }

    this.childProcess = spawn(this.command, this.args, {
      stdio: ["pipe", "pipe", "pipe"],
    });

    this.stdoutReader = readline.createInterface({
      input: this.childProcess.stdout,
    });
    this.stdoutReader.on("line", (line) => this.handleLine(line));

    this.childProcess.stderr.on("data", (chunk) => {
      this.outputChannel.appendLine(`[backend] ${String(chunk).trimEnd()}`);
    });

    this.childProcess.on("exit", (code, signal) => {
      this.outputChannel.appendLine(`[backend] exited with code=${code ?? "null"} signal=${signal ?? "null"}`);
      const error = new Error("Backend process exited unexpectedly.");
      for (const request of this.pending.values()) {
        clearTimeout(request.timeout);
        request.reject(error);
      }
      this.pending.clear();
      this.stdoutReader?.close();
      this.stdoutReader = undefined;
      this.childProcess = undefined;
    });

    this.childProcess.on("error", (error) => {
      this.outputChannel.appendLine(`[backend] process error: ${error.message}`);
    });
  }

  async stop(): Promise<void> {
    if (!this.childProcess) {
      return;
    }

    const runningProcess = this.childProcess;
    this.childProcess = undefined;
    this.stdoutReader?.close();
    this.stdoutReader = undefined;
    for (const request of this.pending.values()) {
      clearTimeout(request.timeout);
      request.reject(new Error("Backend stopped before request completed."));
    }
    this.pending.clear();

    await new Promise<void>((resolve) => {
      runningProcess.once("exit", () => resolve());
      runningProcess.kill();
      setTimeout(resolve, 500);
    });
  }

  async request(method: string, params: unknown, timeoutMs: number): Promise<unknown> {
    await this.start();
    if (!this.childProcess?.stdin.writable) {
      throw new Error("Backend stdin is not writable.");
    }

    const id = randomUUID();
    const payload = JSON.stringify({ id, method, params });

    return new Promise<unknown>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Backend request timed out after ${timeoutMs}ms.`));
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timeout });
      this.childProcess?.stdin.write(`${payload}\n`);
    });
  }

  private handleLine(line: string): void {
    if (!line.trim()) {
      return;
    }

    let parsed: ProcessResponse;
    try {
      parsed = JSON.parse(line) as ProcessResponse;
    } catch (error) {
      this.outputChannel.appendLine(`[backend] non-json stdout: ${line}`);
      this.outputChannel.appendLine(`[backend] parse error: ${(error as Error).message}`);
      return;
    }

    const pending = this.pending.get(parsed.id);
    if (!pending) {
      return;
    }

    clearTimeout(pending.timeout);
    this.pending.delete(parsed.id);

    if (parsed.error) {
      pending.reject(new Error(parsed.error));
      return;
    }

    pending.resolve(parsed.result);
  }
}
