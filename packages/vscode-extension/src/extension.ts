import * as vscode from "vscode";
import { SessionService, OutcomeService, JsonStorageAdapter, PrivacyService } from "@focus-trail/core";
import { ExtensionController } from "./controller.js";
import { buildTreeModel, type TreeNode } from "./tree.js";

let controller: ExtensionController | null = null;
let statusBar: vscode.StatusBarItem | undefined;
let treeProvider: FocusTrailTreeProvider | undefined;

function getController(context: vscode.ExtensionContext): ExtensionController {
  if (!controller) {
    const storage = new JsonStorageAdapter(
      vscode.Uri.joinPath(context.globalStorageUri, "focus-trail.json").fsPath,
    );
    const service = new SessionService(storage);
    const outcomes = new OutcomeService(storage);
    const privacy = new PrivacyService(storage);
    controller = new ExtensionController(service, {
      info: (m) => void vscode.window.showInformationMessage(m),
      error: (m) => void vscode.window.showErrorMessage(m),
    }, undefined, undefined, outcomes, privacy);
  }
  return controller;
}

async function refreshAll(context: vscode.ExtensionContext): Promise<void> {
  if (statusBar) {
    const text = await getController(context).statusText();
    statusBar.text = `$(circle-filled) ${text}`;
    statusBar.show();
  }
  treeProvider?.refresh();
}

class FocusTrailTreeProvider implements vscode.TreeDataProvider<TreeNode> {
  private readonly _onDidChange = new vscode.EventEmitter<TreeNode | undefined>();
  readonly onDidChangeTreeData = this._onDidChange.event;
  constructor(private readonly context: vscode.ExtensionContext) {}
  refresh(): void {
    this._onDidChange.fire(undefined);
  }
  async getTreeItem(node: TreeNode): Promise<vscode.TreeItem> {
    const item = new vscode.TreeItem(node.label, vscode.TreeItemCollapsibleState.None);
    item.description = node.description;
    item.contextValue = node.kind;
    return item;
  }
  async getChildren(): Promise<TreeNode[]> {
    const storage = new JsonStorageAdapter(
      vscode.Uri.joinPath(this.context.globalStorageUri, "focus-trail.json").fsPath,
    );
    const sessions = await new SessionService(storage).list();
    const outcomes = await new OutcomeService(storage).list();
    return buildTreeModel(sessions, outcomes);
  }
}

export function activate(context: vscode.ExtensionContext): void {
  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  context.subscriptions.push(statusBar);
  statusBar.command = "focus-trail.refresh";

  treeProvider = new FocusTrailTreeProvider(context);
  context.subscriptions.push(
    vscode.window.registerTreeDataProvider("focusTrail.sessions", treeProvider),
  );

  void refreshAll(context);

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
    ["focus-trail.refresh", async () => {
      treeProvider?.refresh();
    }],
    ["focus-trail.exportBackup", async (c) => {
      const backup = await c.exportBackup();
      if (!backup) return;
      const uri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file("focustrail-backup.json"),
        filters: { "JSON": ["json"] },
      });
      if (!uri) return;
      await vscode.workspace.fs.writeFile(uri, Buffer.from(backup, "utf8"));
      vscode.window.showInformationMessage("FocusTrail: backup saved");
    }],
    ["focus-trail.deleteAll", async (c) => {
      const confirm = await vscode.window.showWarningMessage(
        "Delete ALL FocusTrail data? This cannot be undone.",
        { modal: true },
        "Delete all data",
      );
      if (confirm !== "Delete all data") return;
      await c.deleteAll();
    }],
  ];
  for (const [name, fn] of cmds) {
    context.subscriptions.push(
      vscode.commands.registerCommand(name, async () => {
        await fn(getController(context));
        await refreshAll(context);
      }),
    );
  }
}

export function deactivate(): void {}
