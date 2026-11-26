import type { FocusSession, Outcome } from "@focus-trail/core";

export interface TreeNode {
  id: string;
  label: string;
  description?: string;
  kind: "session" | "outcome";
  status?: string;
}

/** Pure tree model builder, independent of the vscode API. */
export function buildTreeModel(sessions: FocusSession[], outcomes: Outcome[]): TreeNode[] {
  const outcomeBySession = new Map(outcomes.map((o) => [o.sessionId, o]));
  const nodes: TreeNode[] = [];
  const sorted = [...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  for (const s of sorted) {
    const o = outcomeBySession.get(s.id);
    nodes.push({
      id: `session:${s.id}`,
      label: `${s.status} · ${s.id}`,
      description: s.startedAt,
      kind: "session",
      status: s.status,
    });
    if (o) {
      nodes.push({
        id: `outcome:${o.id}`,
        label: `outcome: ${o.note || "(no note)"}`,
        description: o.tags.join(", ") || undefined,
        kind: "outcome",
      });
    }
  }
  return nodes;
}
