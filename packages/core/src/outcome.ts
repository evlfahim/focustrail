import type { FocusSession, Outcome, OutcomePrivacy } from "./schema.js";
import { createOutcome, validateOutcome, DEFAULT_PRIVACY } from "./schema.js";
import type { StorageAdapter } from "./storage.js";

export interface OutcomeInput {
  note?: string;
  tags?: string[];
  files?: string[];
  tasks?: string[];
  privacy?: Partial<OutcomePrivacy>;
}

export class OutcomeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OutcomeError";
  }
}

function normalizeList(items: string[] | undefined): string[] {
  if (!items) return [];
  return [...new Set(items.map((s) => s.trim()).filter((s) => s.length > 0))];
}

/** Outcome capture service: attaches privacy-toggled outcomes to sessions. */
export class OutcomeService {
  constructor(private readonly storage: StorageAdapter) {}

  async add(
    sessionId: string,
    id: string,
    createdAt: string,
    input: OutcomeInput = {},
  ): Promise<Outcome> {
    const session = await this.storage.getSession(sessionId);
    if (!session) throw new OutcomeError(`session not found: ${sessionId}`);
    if (session.status !== "completed")
      throw new OutcomeError(`cannot capture outcome for a ${session.status} session`);

    const privacy: OutcomePrivacy = {
      ...DEFAULT_PRIVACY,
      ...(input.privacy ?? {}),
    };
    const outcome = createOutcome(id, sessionId, createdAt, {
      note: (input.note ?? "").trim(),
      tags: normalizeList(input.tags),
      files: normalizeList(input.files),
      tasks: normalizeList(input.tasks),
      privacy,
    });
    const problems = validateOutcome(outcome);
    if (problems.length > 0) throw new OutcomeError(`invalid outcome: ${problems.join("; ")}`);

    await this.storage.saveOutcome(outcome);
    const updated: FocusSession = { ...session, outcomeId: outcome.id };
    await this.storage.saveSession(updated);
    return outcome;
  }

  async update(id: string, input: OutcomeInput): Promise<Outcome> {
    const existing = await this.storage.getOutcome(id);
    if (!existing) throw new OutcomeError(`outcome not found: ${id}`);
    const privacy: OutcomePrivacy = {
      ...existing.privacy,
      ...(input.privacy ?? {}),
    };
    const next = createOutcome(existing.id, existing.sessionId, existing.createdAt, {
      note: input.note !== undefined ? input.note.trim() : existing.note,
      tags: input.tags !== undefined ? normalizeList(input.tags) : existing.tags,
      files: input.files !== undefined ? normalizeList(input.files) : existing.files,
      tasks: input.tasks !== undefined ? normalizeList(input.tasks) : existing.tasks,
      privacy,
    });
    const problems = validateOutcome(next);
    if (problems.length > 0) throw new OutcomeError(`invalid outcome: ${problems.join("; ")}`);
    await this.storage.saveOutcome(next);
    return next;
  }

  async get(id: string): Promise<Outcome | null> {
    return this.storage.getOutcome(id);
  }

  async list(): Promise<Outcome[]> {
    return this.storage.listOutcomes();
  }

  async listForSession(sessionId: string): Promise<Outcome[]> {
    const all = await this.storage.listOutcomes();
    return all.filter((o) => o.sessionId === sessionId);
  }

  async delete(id: string): Promise<void> {
    const existing = await this.storage.getOutcome(id);
    if (!existing) throw new OutcomeError(`outcome not found: ${id}`);
    await this.storage.deleteOutcome(id);
    const session = await this.storage.getSession(existing.sessionId);
    if (session && session.outcomeId === id) {
      await this.storage.saveSession({ ...session, outcomeId: null });
    }
  }

  /** Return a copy of the outcome with fields excluded by privacy toggles stripped. */
  sanitize(outcome: Outcome): Outcome {
    return {
      ...outcome,
      note: outcome.privacy.includeNote ? outcome.note : "",
      files: outcome.privacy.includeFiles ? [...outcome.files] : [],
      tasks: outcome.privacy.includeTasks ? [...outcome.tasks] : [],
    };
  }
}
