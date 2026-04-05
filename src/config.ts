import path from "node:path";

import * as vscode from "vscode";

import { ExtensionConfig } from "./types";

export const CONFIG_SECTION = "localNextEdit";

export function getExtensionConfig(context: vscode.ExtensionContext): ExtensionConfig {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  const configuredScript = config.get<string>("backendScript", "").trim();

  return {
    enabled: config.get<boolean>("enabled", true),
    modelPath: config.get<string>("modelPath", "").trim(),
    pythonPath: config.get<string>("pythonPath", "python3").trim() || "python3",
    backendScript: configuredScript || path.join(context.extensionPath, "scripts", "run_next_edit_backend.py"),
    device: config.get<ExtensionConfig["device"]>("device", "auto"),
    additionalArgs: config.get<string[]>("additionalArgs", []),
    debounceMs: config.get<number>("debounceMs", 180),
    requestTimeoutMs: config.get<number>("requestTimeoutMs", 1500),
    maxContextFiles: config.get<number>("maxContextFiles", 0),
    maxRecentChanges: config.get<number>("maxRecentChanges", 12),
    maxNewTokens: config.get<number>("maxNewTokens", 128),
    windowRadius: config.get<number>("windowRadius", 10),
    maxChangedCharacters: config.get<number>("maxChangedCharacters", 800),
    debug: config.get<boolean>("debug", false),
  };
}
