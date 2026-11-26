import * as vscode from "vscode";
import { SessionService, OutcomeService, JsonStorageAdapter } from "@focus-trail/core";
import { ExtensionController } from "./controller.js";

let controller: ExtensionController | null = null;
let statusBar: vscode.StatusBarItem | undefined;

function getController(context: vscode.ExtensionContext): ExtensionController {
  if (!controller) {
    const storage = new JsonStorageAdapter(
      vscode.Uri.joinPath(context.globalStorageUri, "focus-trail.json").fsPath,
    );
    const service = new SessionService(storage);
    const outcomes = new OutcomeService(storage);
    controller = new ExtensionController(service, {
      info: (m) => void vscode.window.showInformationMessage(m),
      error: (m) => void vscode.window.showErrorMessage(m),
    }, undefined, undefined, outcomes);
  }
  return controller;
}

async function refreshStatusBar(context: vscode.ExtensionContext): Promise<void> {
  if (!statusBar) return;
  const text = await getController(context).statusText();
  statusBar.text = `$(circle-filled) ${text}`;
  statusBar.show();
}

export function activate(context: vscode.ExtensionContext): void {
  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  context.subscriptions.push(statusBar);
  void refreshStatusBar(context);

  const cmds: Array<[string, (c: ExtensionController) => Promise<unknown>]> = [
    ["focus-trail.start", (c) => c.start()],
    ["focus-trail.pause", (c) => c.pause()],
    ["focus-trail.resume", (c) => c.resume()],
    ["focus-trail.complete", (c) => c.complete()],
    ["focus-trail.cancel", (c) => c.cancel()],
    ["focus-trail.interrupt", (c) => c.interrupt()],
    ["focus-trail.captureOutcome", async (c) => {
      const note = await vscode.window.showInputBox({ prompt: "What did you do?", placeHolder: "Outcome note" });
      if (note === undefined) return;
      const tags = await vscode.window.showInputBox({ prompt: "Tags (comma separated)", placeHolder: "deep-work, bugfix" });
      const files = await vscode.window.showInputBox({ prompt: "Files touched (comma separated)", placeHolder: "src/a.ts" });
      const tasks = await vscode.window.showInputBox({ prompt: "Tasks (comma separated)", placeHolder: "write tests" });
      const split = (v?: string) => (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);
      await c.captureOutcome({ note, tags: split(tags), files: split(files), tasks: split(tasks) });
    }],
  ];
  for (const [name, fn] of cmds) {
    context.subscriptions.push(
      vscode.commands.registerCommand(name, async () => {
        await fn(getController(context));
        await refreshStatusBar(context);
      }),
    );
  }
}

export function deactivate(): void {}
