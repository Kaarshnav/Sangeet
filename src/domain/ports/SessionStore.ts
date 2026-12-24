/**
 * Where the one session snapshot lives (AD-10). The payload is JSON text the
 * session service owns; the store only keeps it.
 */
export interface SessionStore {
  /** The saved payload, or null when none was ever saved. */
  loadSession(): Promise<string | null>;
  /** Replaces the single snapshot in one statement, so a kill mid-save leaves the old one whole. */
  saveSession(payload: string, savedAt: number): Promise<void>;
  clearSession(): Promise<void>;
}
