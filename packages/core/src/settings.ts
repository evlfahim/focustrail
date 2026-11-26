/** Local-first privacy settings and data-control service. */

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PrivacySettings {
  includeNote: boolean;
  includeFiles: boolean;
  includeTasks: boolean;
  /** When true, the app must never make network calls (enforced by design + tests). */
  localOnly: boolean;
}

export const DEFAULT_SETTINGS: PrivacySettings = {
  includeNote: true,
  includeFiles: false,
  includeTasks: true,
  localOnly: true,
};

export class SettingsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SettingsError";
  }
}

/** Persists privacy settings to a key-value store (localStorage, file, etc.). */
export class SettingsService {
  constructor(
    private readonly kv: KeyValueStore,
    private readonly key = "focus-trail:settings",
  ) {}

  async load(): Promise<PrivacySettings> {
    const raw = this.kv.getItem(this.key);
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      const parsed = JSON.parse(raw) as Partial<PrivacySettings>;
      return {
        includeNote: typeof parsed.includeNote === "boolean" ? parsed.includeNote : DEFAULT_SETTINGS.includeNote,
        includeFiles: typeof parsed.includeFiles === "boolean" ? parsed.includeFiles : DEFAULT_SETTINGS.includeFiles,
        includeTasks: typeof parsed.includeTasks === "boolean" ? parsed.includeTasks : DEFAULT_SETTINGS.includeTasks,
        localOnly: typeof parsed.localOnly === "boolean" ? parsed.localOnly : DEFAULT_SETTINGS.localOnly,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  async save(settings: PrivacySettings): Promise<PrivacySettings> {
    const clean: PrivacySettings = {
      includeNote: !!settings.includeNote,
      includeFiles: !!settings.includeFiles,
      includeTasks: !!settings.includeTasks,
      localOnly: !!settings.localOnly,
    };
    this.kv.setItem(this.key, JSON.stringify(clean));
    return clean;
  }

  async update(partial: Partial<PrivacySettings>): Promise<PrivacySettings> {
    const current = await this.load();
    return this.save({ ...current, ...partial });
  }

  async reset(): Promise<PrivacySettings> {
    this.kv.removeItem(this.key);
    return { ...DEFAULT_SETTINGS };
  }
}
