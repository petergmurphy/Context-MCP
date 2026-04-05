import * as vscode from "vscode";

import { PythonNextEditBackend } from "./backend/pythonBackend";
import { CONFIG_SECTION, getExtensionConfig } from "./config";
import { EditHistoryStore } from "./context/editHistory";
import { LocalNextEditInlineCompletionProvider } from "./inlineCompletionProvider";

let activeBackend: PythonNextEditBackend | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel("Local Next Edit");
  const history = new EditHistoryStore();

  for (const document of vscode.workspace.textDocuments) {
    history.seedDocument(document.uri.toString(), document.getText());
  }

  let config = getExtensionConfig(context);
  let backend = new PythonNextEditBackend(config, outputChannel);
  activeBackend = backend;
  const provider = new LocalNextEditInlineCompletionProvider(
    () => config,
    () => backend,
    history,
    outputChannel,
  );

  context.subscriptions.push(
    outputChannel,
    vscode.languages.registerInlineCompletionItemProvider({ scheme: "file" }, provider),
    vscode.workspace.onDidOpenTextDocument((document) => {
      history.seedDocument(document.uri.toString(), document.getText());
    }),
    vscode.workspace.onDidChangeTextDocument((event) => {
      const uri = event.document.uri.toString();
      const currentText = event.document.getText();
      const previousText = history.getCurrentText(uri) ?? currentText;
      history.recordChange(uri, event.document.fileName, previousText, currentText);
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (!event.affectsConfiguration(CONFIG_SECTION)) {
        return;
      }

      const previousBackend = backend;
      config = getExtensionConfig(context);
      backend = new PythonNextEditBackend(config, outputChannel);
      activeBackend = backend;
      void previousBackend.stop();
    }),
    vscode.commands.registerCommand("localNextEdit.startBackend", async () => {
      try {
        await backend.start();
        void vscode.window.showInformationMessage("Local Next Edit backend started.");
      } catch (error) {
        void vscode.window.showErrorMessage(`Failed to start Local Next Edit backend: ${String(error)}`);
      }
    }),
    vscode.commands.registerCommand("localNextEdit.stopBackend", async () => {
      await backend.stop();
      void vscode.window.showInformationMessage("Local Next Edit backend stopped.");
    }),
    vscode.commands.registerCommand("localNextEdit.showDebugInfo", async () => {
      const debugInfo = provider.getLastDebugSnapshot() ?? {
        message: "No autocomplete requests have been processed yet.",
      };
      const document = await vscode.workspace.openTextDocument({
        language: "json",
        content: JSON.stringify(debugInfo, undefined, 2),
      });
      await vscode.window.showTextDocument(document, { preview: false });
    }),
  );
}

export async function deactivate(): Promise<void> {
  const backend = activeBackend;
  activeBackend = undefined;
  if (backend) {
    await backend.stop();
  }
}
