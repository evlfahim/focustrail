export const CORE_VERSION = "0.1.0";

export interface FocusSession {
  id: string;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number;
  tags: string[];
}

export function createSession(id: string, startedAt: string): FocusSession {
  return { id, startedAt, endedAt: null, durationMinutes: 0, tags: [] };
}
