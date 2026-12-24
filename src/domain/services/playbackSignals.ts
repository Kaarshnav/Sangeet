/** Songs that failed to play this session; lists show a warning icon (E04-REQ-22). */
export class UnplayableRegistry {
  private ids: ReadonlySet<string> = new Set();
  private listeners = new Set<() => void>();

  getSnapshot = (): ReadonlySet<string> => this.ids;

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  has(trackId: string): boolean {
    return this.ids.has(trackId);
  }

  add(trackId: string) {
    if (this.ids.has(trackId)) {
      return;
    }
    this.ids = new Set(this.ids).add(trackId);
    this.listeners.forEach(l => l());
  }
}

/** One short message at a time for the playback toast. */
export class PlaybackNotice {
  private current: { text: string; seq: number } | null = null;
  private seq = 0;
  private listeners = new Set<() => void>();

  /** Each message is a new object, so the same text twice still re-triggers the toast. */
  getSnapshot = () => this.current;

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  show(text: string) {
    this.current = { text, seq: ++this.seq };
    this.listeners.forEach(l => l());
  }

  clear() {
    if (this.current) {
      this.current = null;
      this.listeners.forEach(l => l());
    }
  }
}

export const MESSAGE_SKIPPED =
  "Couldn't play this file. It may be damaged. Skipped to the next track.";
export const MESSAGE_UNPLAYABLE = "Couldn't play this file. It may be damaged.";
export const MESSAGE_PROTECTED_SKIPPED =
  "This file is protected and can't be played. Skipped to the next track.";
export const MESSAGE_PROTECTED = "This file is protected and can't be played.";
export const MESSAGE_LOOP_STOPPED =
  "Several songs in a row couldn't be played. Playback stopped.";
