import {
  SCAN_MAX_DEPTH,
  SCAN_PROGRESS_AFTER_MS,
  SCAN_READ_CONCURRENCY,
  SUPPORTED_AUDIO_EXTENSIONS,
  UNSUPPORTED_AUDIO_EXTENSIONS,
} from '../constants';
import { foldTrackKey, normalizeRelativePath } from '../paths';
import type { FileSystem } from '../ports/FileSystem';
import type {
  InFlightRead,
  KnownTrack,
  LibraryStore,
  TrackUpsert,
} from '../ports/LibraryStore';
import type { TagReader } from '../ports/TagReader';
import { withFallbacks } from '../tags';

export interface Clock {
  now(): number;
  /** Runs `fn` after `ms`; returns a cancel function. Drives the 1 s progress delay (REQ-10). */
  after?(ms: number, fn: () => void): () => void;
}

const realClock: Clock = {
  now: () => Date.now(),
  after: (ms, fn) => {
    const id = setTimeout(fn, ms);
    return () => clearTimeout(id);
  },
};

export interface ScanResult {
  found: number;
  added: number;
  updated: number;
  removed: number;
  /** Partial, unreadable, damaged or quarantined files; retried next scan. */
  skipped: number;
  /** Files in iCloud that are not on the device (INV-4). */
  unavailable: number;
}

export interface ScanState {
  phase: 'idle' | 'scanning';
  /** A scan has ended successfully, so "no songs" is now a fact (REQ-19, REQ-21). A failed scan does not count. */
  hasCompleted: boolean;
  /** True once a scan has run longer than the progress delay (REQ-10). */
  showProgress: boolean;
  progress: { done: number; total: number };
  /** Upper-case names of unsupported audio formats seen by the last scan (REQ-22). */
  unsupportedFormats: string[];
  /** Counts up whenever the library changed, so screens know to reload. */
  libraryVersion: number;
  lastResult: ScanResult | null;
  error: string | null;
}

interface FoundFile {
  trackId: string;
  key: string;
  sizeBytes: number;
  mtimeMs: number;
}

interface Walk {
  files: Map<string, FoundFile>;
  unavailable: Set<string>;
  unsupported: Set<string>;
  /** Folders that could not be listed; their known songs are kept. */
  failedFolders: string[];
}

const SUPPORTED = new Set<string>(SUPPORTED_AUDIO_EXTENSIONS);
const UNSUPPORTED = new Set<string>(UNSUPPORTED_AUDIO_EXTENSIONS);

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/**
 * Keeps the library equal to the songs in Documents (E02-REQ-01 to 18).
 * Pure over its ports: file system, tag reader, library store and clock.
 */
export class ScanService {
  private state: ScanState = {
    phase: 'idle',
    hasCompleted: false,
    showProgress: false,
    progress: { done: 0, total: 0 },
    unsupportedFormats: [],
    libraryVersion: 0,
    lastResult: null,
    error: null,
  };
  private listeners = new Set<(state: ScanState) => void>();
  private running: Promise<ScanResult | null> | null = null;
  private followUp = false;
  private startedAt = 0;

  constructor(
    private readonly fs: FileSystem,
    private readonly tags: TagReader,
    private readonly store: LibraryStore,
    private readonly clock: Clock = realClock,
  ) {}

  getState(): ScanState {
    return this.state;
  }

  subscribe(listener: (state: ScanState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Starts a scan. During a scan, any number of requests become exactly one
   * follow-up scan (REQ-04). Resolves with the last scan's result; never throws.
   */
  requestScan(): Promise<ScanResult | null> {
    if (this.running) {
      this.followUp = true;
      return this.running;
    }
    const run = this.runUntilQuiet();
    this.running = run;
    return run;
  }

  private async runUntilQuiet(): Promise<ScanResult | null> {
    this.set({ phase: 'scanning' });
    let result: ScanResult | null = null;
    try {
      do {
        this.followUp = false;
        result = await this.runOnce();
      } while (this.followUp);
    } finally {
      // Same tick as the follow-up check, so no request can fall in between (REQ-04).
      this.running = null;
    }
    this.set({ phase: 'idle' });
    return result;
  }

  private set(patch: Partial<ScanState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(l => l(this.state));
  }

  private tick(patch: Partial<ScanState> = {}) {
    const slow = this.clock.now() - this.startedAt > SCAN_PROGRESS_AFTER_MS;
    this.set({ ...patch, showProgress: this.state.showProgress || slow });
  }

  private async runOnce(): Promise<ScanResult | null> {
    this.startedAt = this.clock.now();
    this.set({
      showProgress: false,
      progress: { done: 0, total: 0 },
      error: null,
    });
    const cancel = this.clock.after?.(SCAN_PROGRESS_AFTER_MS, () =>
      this.set({ showProgress: true }),
    );
    try {
      const result = await this.scan();
      this.set({ hasCompleted: true, lastResult: result });
      return result;
    } catch (error) {
      // A failed scan changes nothing in the library and is not "completed" (INV-5).
      this.set({ error: String(error) });
      return null;
    } finally {
      cancel?.();
    }
  }

  private async scan(): Promise<ScanResult> {
    await this.settleLeftoverReads();
    const walk = await this.walk();
    const known = new Map<string, KnownTrack>();
    for (const t of await this.store.listKnownTracks()) {
      known.set(foldTrackKey(t.trackId), t);
    }
    const quarantined = new Map<string, KnownTrack>();
    for (const q of await this.store.loadQuarantine()) {
      quarantined.set(foldTrackKey(q.trackId), q);
    }

    let skipped = 0;
    const toRead: FoundFile[] = [];
    const released: string[] = [];
    for (const file of walk.files.values()) {
      const old = known.get(file.key);
      const bad = quarantined.get(file.key);
      if (bad) {
        if (bad.sizeBytes === file.sizeBytes && bad.mtimeMs === file.mtimeMs) {
          skipped += 1;
          continue;
        }
        released.push(bad.trackId);
      }
      if (
        !old ||
        old.sizeBytes !== file.sizeBytes ||
        old.mtimeMs !== file.mtimeMs
      ) {
        toRead.push(file);
      }
    }
    for (const [key, q] of quarantined) {
      if (!walk.files.has(key)) {
        released.push(q.trackId);
      }
    }
    if (released.length > 0) {
      await this.store.releaseQuarantine(released);
    }

    const outcome = await this.readAll(toRead, known);
    skipped += outcome.skipped;

    const gone: string[] = [];
    for (const [key, track] of known) {
      const covered = walk.failedFolders.some(f =>
        track.trackId.toLowerCase().startsWith(f.toLowerCase() + '/'),
      );
      if (!walk.files.has(key) && !walk.unavailable.has(key) && !covered) {
        gone.push(track.trackId);
      }
    }
    await this.store.removeTracks(gone);
    if (gone.length > 0) {
      this.set({ libraryVersion: this.state.libraryVersion + 1 });
    }
    // "No supported music" only when nothing supported was seen at all (REQ-22).
    const onlyUnsupported =
      walk.files.size === 0 &&
      walk.unavailable.size === 0 &&
      walk.failedFolders.length === 0;
    this.set({
      unsupportedFormats: onlyUnsupported
        ? [...walk.unsupported].sort().map(e => e.toUpperCase())
        : [],
    });
    return {
      found: walk.files.size,
      added: outcome.added,
      updated: outcome.updated,
      removed: gone.length,
      skipped,
      unavailable: walk.unavailable.size,
    };
  }

  /**
   * A mark left by an earlier run means the app died while reading that file.
   * A file read alone is the culprit (quarantine); one read among others is a
   * suspect and is read alone this time (INV-5).
   */
  private suspects = new Set<string>();
  private async settleLeftoverReads() {
    const left = await this.store.loadInFlight();
    this.suspects = new Set();
    const culprits: KnownTrack[] = [];
    for (const r of left) {
      if (r.solo) {
        culprits.push({
          trackId: r.trackId,
          sizeBytes: r.sizeBytes,
          mtimeMs: r.mtimeMs,
        });
      } else {
        this.suspects.add(foldTrackKey(r.trackId));
      }
    }
    await this.store.quarantine(culprits);
    await this.store.clearInFlight(left.map(r => r.trackId));
  }

  private async walk(): Promise<Walk> {
    const walk: Walk = {
      files: new Map(),
      unavailable: new Set(),
      unsupported: new Set(),
      failedFolders: [],
    };
    const visited = new Set<string>();
    const pending: { path: string; depth: number }[] = [{ path: '', depth: 0 }];
    while (pending.length > 0) {
      const { path, depth } = pending.pop()!;
      let listing;
      try {
        listing = await this.fs.listDirectory(path);
      } catch (error) {
        if (path === '') {
          throw error; // Nothing can be said about the library (REQ-16).
        }
        walk.failedFolders.push(path);
        continue;
      }
      if (path === '') {
        visited.add(listing.id);
      }
      for (const entry of listing.entries) {
        if (entry.name.startsWith('.')) {
          continue; // Hidden, ".DS_Store" and "._song.mp3" included (REQ-05).
        }
        if (path === '' && entry.kind === 'dir' && entry.name === 'Inbox') {
          continue; // iOS puts received files here until the import sheet is answered.
        }
        let id: string;
        try {
          id = normalizeRelativePath(
            path ? `${path}/${entry.name}` : entry.name,
          );
        } catch {
          continue;
        }
        if (entry.kind === 'dir') {
          if (depth + 1 <= SCAN_MAX_DEPTH && !visited.has(entry.id)) {
            visited.add(entry.id); // Each folder once, loops included (REQ-06).
            pending.push({ path: id, depth: depth + 1 });
          }
        } else if (entry.kind === 'file') {
          const ext = extensionOf(entry.name);
          const key = foldTrackKey(id);
          if (SUPPORTED.has(ext)) {
            if (entry.notDownloaded) {
              walk.unavailable.add(key);
            } else {
              walk.files.set(key, {
                trackId: id,
                key,
                sizeBytes: entry.sizeBytes,
                mtimeMs: entry.mtimeMs,
              });
            }
          } else if (UNSUPPORTED.has(ext)) {
            walk.unsupported.add(ext);
          }
        }
      }
      this.tick();
    }
    return walk;
  }

  private async readAll(
    files: FoundFile[],
    known: Map<string, KnownTrack>,
  ): Promise<{ added: number; updated: number; skipped: number }> {
    const out = { added: 0, updated: 0, skipped: 0 };
    this.tick({ progress: { done: 0, total: files.length } });
    let done = 0;
    const suspects = files.filter(f => this.suspects.has(f.key));
    const others = files.filter(f => !this.suspects.has(f.key));
    for (const [group, size, solo] of [
      [suspects, 1, true],
      [others, SCAN_READ_CONCURRENCY, false],
    ] as const) {
      for (let i = 0; i < group.length; i += size) {
        const chunk = group.slice(i, i + size);
        const marks: InFlightRead[] = chunk.map(f => ({
          trackId: f.trackId,
          sizeBytes: f.sizeBytes,
          mtimeMs: f.mtimeMs,
          solo,
        }));
        await this.store.markInFlight(marks);
        const results = await Promise.all(chunk.map(f => this.readOne(f)));
        await this.store.clearInFlight(chunk.map(f => f.trackId));
        const rows = results.filter((r): r is TrackUpsert => r !== null);
        await this.store.upsertTracks(rows);
        out.skipped += results.length - rows.length;
        for (const row of rows) {
          known.has(foldTrackKey(row.trackId)) ? out.updated++ : out.added++;
        }
        done += chunk.length;
        this.tick({
          progress: { done, total: files.length },
          ...(rows.length > 0
            ? { libraryVersion: this.state.libraryVersion + 1 }
            : {}),
        });
      }
    }
    return out;
  }

  /** Reads one file; null means skip now and retry next scan (REQ-07, REQ-14). */
  private async readOne(file: FoundFile): Promise<TrackUpsert | null> {
    try {
      if (file.sizeBytes <= 0) {
        return null;
      }
      const same = (s: { sizeBytes: number; mtimeMs: number } | null) =>
        s !== null &&
        s.sizeBytes === file.sizeBytes &&
        s.mtimeMs === file.mtimeMs;
      if (!same(await this.fs.statFile(file.trackId))) {
        return null; // Still being copied, or gone.
      }
      const data = await this.tags.readTags(file.trackId);
      if (!same(await this.fs.statFile(file.trackId))) {
        return null; // Changed while it was read.
      }
      return {
        trackId: file.trackId,
        sizeBytes: file.sizeBytes,
        mtimeMs: file.mtimeMs,
        genre: data.genre,
        year: data.year ?? null,
        durationMs: data.durationMs,
        artPath: data.artPath,
        ...withFallbacks(file.trackId, data),
      };
    } catch {
      return null;
    }
  }
}
