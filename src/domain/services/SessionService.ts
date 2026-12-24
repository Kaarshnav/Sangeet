import { SESSION_SAVE_INTERVAL_SECONDS } from '../constants';
import type { FileSystem } from '../ports/FileSystem';
import type { LibraryStore } from '../ports/LibraryStore';
import type { RepeatMode } from '../ports/PlayerEngine';
import type { SessionStore } from '../ports/SessionStore';
import type { NowPlayingStore } from './NowPlayingStore';
import type { PlaybackService } from './PlaybackService';

export const SESSION_VERSION = 1;
const STAT_BATCH = 32;

/**
 * What is saved (AD-10, INV-2): track ids are relative paths, never absolute
 * ones, so the session survives a reinstall that changes the container path.
 */
export interface SessionSnapshot {
  v: number;
  /** Play order, with the songs the listener added right after the current one. */
  order: string[];
  /** The unshuffled list, for shuffle off. */
  original: string[];
  index: number;
  upNext: number;
  positionMs: number;
  shuffle: boolean;
  repeat: RepeatMode;
  rate: number;
}

const isIds = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(x => typeof x === 'string');

/** The snapshot, or null when the text is not one (E04-REQ-76). */
export function parseSnapshot(raw: string): SessionSnapshot | null {
  let j: unknown;
  try {
    j = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof j !== 'object' || j === null) {
    return null;
  }
  const o = j as Record<string, unknown>;
  if (
    o.v !== SESSION_VERSION ||
    !isIds(o.order) ||
    !isIds(o.original) ||
    typeof o.index !== 'number' ||
    !Number.isInteger(o.index) ||
    o.index < 0 ||
    o.index >= o.order.length ||
    typeof o.shuffle !== 'boolean' ||
    (o.repeat !== 'off' && o.repeat !== 'all' && o.repeat !== 'one')
  ) {
    return null;
  }
  const num = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return {
    v: SESSION_VERSION,
    order: o.order,
    original: o.original,
    index: o.index,
    upNext: Math.max(
      0,
      Math.min(Math.trunc(num(o.upNext, 0)), o.order.length - 1 - o.index),
    ),
    positionMs: Math.max(0, num(o.positionMs, 0)),
    shuffle: o.shuffle,
    repeat: o.repeat,
    rate: num(o.rate, 1),
  };
}

export interface SessionDeps {
  sessions: SessionStore;
  library: Pick<LibraryStore, 'listSongs'>;
  files: Pick<FileSystem, 'statFile'>;
  store: NowPlayingStore;
  playback: PlaybackService;
  /** Clock in ms; tests pass a fake one. */
  now?: () => number;
}

/**
 * Saves the play session and puts it back at launch, paused (AD-10, story 4.3).
 * Saves: on song change, pause, queue and mode edits, entering the background
 * (`saveNow`), and every 30 s of playback, checked on each progress tick. A hard
 * kill can lose up to 30 s of position.
 */
export class SessionService {
  private now: () => number;
  private lastSaveAt = 0;
  private dirty = false;
  private writing: Promise<void> | null = null;
  private unsubscribe: Array<() => void> = [];
  private lastId: string | null = null;
  private wasPlaying = false;
  /** False while restore runs: a save then would see an empty player and wipe the snapshot. */
  private ready = false;
  private wanted = false;
  private stopped = false;

  constructor(private deps: SessionDeps) {
    this.now = deps.now ?? Date.now;
  }

  /** Restores a saved session, then starts saving. Never throws. */
  async start(): Promise<void> {
    try {
      await this.restore();
    } catch {
      // A bad restore starts clean; saving still begins.
    }
    if (this.stopped) {
      return;
    }
    this.ready = true;
    this.watch();
    // Saves asked for during the restore, or a song the listener started meanwhile, are written now.
    if (this.wanted || this.deps.store.getState().currentId !== null) {
      this.saveNow();
    }
  }

  /** Stops saving; a start() still restoring does not go on to listen. */
  stop() {
    this.stopped = true;
    this.unsubscribe.forEach(u => u());
    this.unsubscribe = [];
  }

  /** Waits for any write in flight; for tests and shutdown. */
  async idle(): Promise<void> {
    while (this.writing) {
      await this.writing;
    }
  }

  private watch() {
    const { store } = this.deps;
    const state = store.getState();
    this.lastId = state.currentId;
    this.wasPlaying = state.playing;
    this.lastSaveAt = this.now();
    this.unsubscribe.push(
      store.subscribe(s => {
        const changed = s.currentId !== this.lastId;
        const paused = this.wasPlaying && !s.playing;
        this.lastId = s.currentId;
        this.wasPlaying = s.playing;
        if (changed || paused) {
          this.saveNow();
        }
      }),
      store.subscribeQueueView(() => this.saveNow()),
      store.subscribeModes(() => this.saveNow()),
      store.subscribeProgress(() => {
        if (
          store.getState().playing &&
          this.now() - this.lastSaveAt >= SESSION_SAVE_INTERVAL_SECONDS * 1000
        ) {
          this.saveNow();
        }
      }),
    );
  }

  /** Asks for a save; saves that pile up while one is writing become one more write. */
  saveNow() {
    if (this.stopped) {
      return;
    }
    if (!this.ready) {
      this.wanted = true;
      return;
    }
    this.dirty = true;
    this.lastSaveAt = this.now();
    if (!this.writing) {
      this.writing = this.flush().finally(() => {
        this.writing = null;
      });
    }
  }

  private async flush() {
    // Let the changes of this tick finish first, so index, song and position agree.
    await Promise.resolve();
    while (this.dirty) {
      this.dirty = false;
      const payload = this.build();
      try {
        if (payload === null) {
          // Nothing is queued any more: a stale session must not come back.
          await this.deps.sessions.clearSession();
        } else {
          await this.deps.sessions.saveSession(payload, this.now());
        }
      } catch {
        // A failed save is retried by the next event; playback goes on.
      }
    }
  }

  private build(): string | null {
    const { store, playback } = this.deps;
    const session = playback.getSession();
    if (session.index < 0 || store.getState().currentId === null) {
      return null;
    }
    const modes = store.getModes();
    const snapshot: SessionSnapshot = {
      v: SESSION_VERSION,
      order: session.order,
      original: session.original,
      index: session.index,
      upNext: session.upNext,
      positionMs: Math.max(0, Math.round(session.positionMs)),
      shuffle: modes.shuffle,
      repeat: modes.repeat,
      rate: modes.rate,
    };
    return JSON.stringify(snapshot);
  }

  private async present(ids: string[]): Promise<Set<string>> {
    const unique = [...new Set(ids)];
    const ok = new Set<string>();
    for (let i = 0; i < unique.length; i += STAT_BATCH) {
      await Promise.all(
        unique.slice(i, i + STAT_BATCH).map(async id => {
          try {
            if ((await this.deps.files.statFile(id)) !== null) {
              ok.add(id);
            }
          } catch {
            // Unreadable counts as missing.
          }
        }),
      );
    }
    return ok;
  }

  /**
   * Loads the saved session paused (E04-REQ-71, 72). It reads the library
   * database, not the scan, so the dock card shows at once (E04-REQ-77).
   */
  async restore(): Promise<void> {
    const { sessions, store, playback } = this.deps;
    const raw = await sessions.loadSession();
    if (raw === null) {
      return;
    }
    const snap = parseSnapshot(raw);
    if (!snap) {
      await sessions.clearSession().catch(() => {});
      return;
    }
    const library = new Map(
      (await this.deps.library.listSongs())
        .filter(s => s.available)
        .map(s => [s.trackId, s]),
    );
    const known = [...new Set([...snap.order, ...snap.original])].filter(id =>
      library.has(id),
    );
    const ok = await this.present(known);
    const currentId = snap.order[snap.index];
    if (!ok.has(currentId)) {
      // The saved song is gone: an empty player (E04-REQ-74).
      await sessions.clearSession().catch(() => {});
      return;
    }
    const songs = [];
    let index = 0;
    let upNext = 0;
    for (let i = 0; i < snap.order.length; i++) {
      if (!ok.has(snap.order[i])) {
        continue; // E04-REQ-73
      }
      if (i === snap.index) {
        index = songs.length;
      } else if (i > snap.index && i <= snap.index + snap.upNext) {
        upNext += 1;
      }
      songs.push(library.get(snap.order[i])!);
    }
    const original = snap.original
      .filter(id => ok.has(id))
      .map(id => library.get(id)!);
    if (this.stopped) {
      return;
    }
    if (store.getState().currentId !== null) {
      return; // The listener already started something: that wins.
    }
    store.restoreState(
      songs,
      songs.map(s => s.trackId),
      original.map(s => s.trackId),
      currentId,
    );
    playback.restore({
      songs,
      original,
      index,
      upNext,
      positionMs: snap.positionMs,
      shuffle: snap.shuffle,
      repeat: snap.repeat,
      rate: snap.rate,
    });
  }
}
