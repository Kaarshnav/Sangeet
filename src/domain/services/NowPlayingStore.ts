import type { LibrarySong } from '../ports/LibraryStore';

export interface NowPlayingState {
  /** Track ids in play order; unavailable songs are never in it (INV-4). */
  queue: string[];
  currentId: string | null;
  playing: boolean;
}

export interface PlaybackProgress {
  positionMs: number;
  durationMs: number;
}

type Listener = (s: NowPlayingState) => void;

/**
 * What the store asks of the playback service once one is attached. Without
 * one (tests of screens) the store only changes its own state.
 */
export interface PlaybackCommands {
  /** The queue (play order, available songs only) and current song changed. */
  setQueue(
    songs: LibrarySong[],
    currentId: string | null,
    playing: boolean,
  ): void;
  play(): void;
  toggle(): void;
  next(): void;
  previous(): void;
}

/**
 * In-memory queue and current song seen by the screens. With a service
 * attached (AD-3) the engine owns the order and playhead: user actions are
 * forwarded as commands, and `mirror` copies engine state back here.
 */
export class NowPlayingStore {
  private commands: PlaybackCommands | null = null;
  private songs = new Map<string, LibrarySong>();
  private progress: PlaybackProgress = { positionMs: 0, durationMs: 0 };
  private progressListeners = new Set<() => void>();
  private state: NowPlayingState = {
    queue: [],
    currentId: null,
    playing: false,
  };
  private listeners = new Set<Listener>();

  constructor(private random: () => number = Math.random) {}

  getState = (): NowPlayingState => this.state;

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  /** The playback service attaches itself once; screens keep calling the store. */
  attach(commands: PlaybackCommands | null) {
    this.commands = commands;
  }

  getProgress = (): PlaybackProgress => this.progress;

  /** Progress ticks about once a second; kept apart so lists do not re-render. */
  subscribeProgress = (l: () => void): (() => void) => {
    this.progressListeners.add(l);
    return () => this.progressListeners.delete(l);
  };

  /** Engine to screens: copy what the engine reports without sending a command. */
  mirror(patch: Partial<NowPlayingState>) {
    const next = { ...this.state, ...patch };
    if (
      next.currentId === this.state.currentId &&
      next.playing === this.state.playing &&
      next.queue === this.state.queue
    ) {
      return;
    }
    this.set(next);
  }

  mirrorProgress(progress: PlaybackProgress) {
    if (
      progress.positionMs === this.progress.positionMs &&
      progress.durationMs === this.progress.durationMs
    ) {
      return;
    }
    this.progress = progress;
    this.progressListeners.forEach(l => l());
  }

  private remember(visible: LibrarySong[]) {
    visible.forEach(s => this.songs.set(s.trackId, s));
  }

  private queueSongs(queue: string[]): LibrarySong[] {
    return queue.flatMap(id => {
      const song = this.songs.get(id);
      return song ? [song] : [];
    });
  }

  private set(next: NowPlayingState) {
    this.state = next;
    this.listeners.forEach(l => l(next));
  }

  /** Tapping a row: queue becomes the visible list; the tapped song is current (REQ-17). */
  playFrom(visible: LibrarySong[], trackId: string) {
    const song = visible.find(s => s.trackId === trackId);
    if (!song || !song.available) {
      return;
    }
    this.remember(visible);
    const queue = visible.filter(s => s.available).map(s => s.trackId);
    if (this.state.currentId === trackId) {
      // Already current: never restart (REQ-18); resume if paused. A different
      // page still replaces the queue (E03-REQ-38) and keeps the current song.
      const same =
        queue.length === this.state.queue.length &&
        queue.every((id, i) => id === this.state.queue[i]);
      if (!same) {
        this.set({ queue, currentId: trackId, playing: this.state.playing });
        this.commands?.setQueue(
          this.queueSongs(queue),
          trackId,
          this.state.playing,
        );
      }
      if (!this.state.playing) {
        this.set({ ...this.state, playing: true });
        this.commands?.play();
      }
      return;
    }
    this.set({
      queue,
      currentId: trackId,
      playing: true,
    });
    this.commands?.setQueue(this.queueSongs(queue), trackId, true);
  }

  playAll(visible: LibrarySong[]) {
    const ids = visible.filter(s => s.available).map(s => s.trackId);
    if (ids.length > 0) {
      this.remember(visible);
      this.set({ queue: ids, currentId: ids[0], playing: true });
      this.commands?.setQueue(this.queueSongs(ids), ids[0], true);
    }
  }

  shuffle(visible: LibrarySong[]) {
    const ids = visible.filter(s => s.available).map(s => s.trackId);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    if (ids.length > 0) {
      this.remember(visible);
      this.set({ queue: ids, currentId: ids[0], playing: true });
      this.commands?.setQueue(this.queueSongs(ids), ids[0], true);
    }
  }

  /** Drops songs that are no longer available (after a rescan); clears the current song if gone. */
  prune(songs: LibrarySong[]) {
    const ok = new Set(songs.filter(s => s.available).map(s => s.trackId));
    const queue = this.state.queue.filter(id => ok.has(id));
    const gone = this.state.currentId !== null && !ok.has(this.state.currentId);
    if (queue.length === this.state.queue.length && !gone) {
      return;
    }
    const currentId = gone ? null : this.state.currentId;
    const playing = gone ? false : this.state.playing;
    this.set({ queue, currentId, playing });
    this.remember(songs);
    this.commands?.setQueue(this.queueSongs(queue), currentId, playing);
  }

  togglePlaying() {
    if (!this.state.currentId) {
      return;
    }
    if (this.commands) {
      this.commands.toggle();
      return;
    }
    this.set({ ...this.state, playing: !this.state.playing });
  }

  previous() {
    this.commands?.previous();
  }

  /** Dock Next. With a service the end-of-queue rules live there; without one it wraps. */
  next() {
    if (this.commands) {
      if (this.state.currentId) {
        this.commands.next();
      }
      return;
    }
    const { queue, currentId } = this.state;
    if (!currentId || queue.length === 0) {
      return;
    }
    const at = queue.indexOf(currentId);
    this.set({ ...this.state, currentId: queue[(at + 1) % queue.length] });
  }
}
