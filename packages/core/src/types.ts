import type { FocusSession, Outcome } from "./schema.js";

export interface StorageAdapter {
  saveSession(s: FocusSession): Promise<void>;
  getSession(id: string): Promise<FocusSession | null>;
  listSessions(): Promise<FocusSession[]>;
  deleteSession(id: string): Promise<void>;
  saveOutcome(o: Outcome): Promise<void>;
  getOutcome(id: string): Promise<Outcome | null>;
  listOutcomes(): Promise<Outcome[]>;
  deleteOutcome(id: string): Promise<void>;
  close(): Promise<void>;
}
