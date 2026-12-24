import { SPEED_MAX, SPEED_MIN } from '../constants';
import type { LibrarySong } from '../ports/LibraryStore';
import type { RepeatMode } from '../ports/PlayerEngine';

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

/** Shuffle, repeat and speed; kept apart from the queue so only the player re-renders. */
export interface PlaybackModes {
  shuffle: boolean;
  repeat: RepeatMode;
  rate: number;
}

/**
 * The play order as the queue sheet needs it. `ids` can hold a song twice;
 * rows are told apart by position. The `upNext` songs right after `index`
 * are "Playing next" (added by the listener), the rest "Next from".
 */
export interface QueueView {
  ids: string[];
  index: number;
  upNext: number;
}

/** Repeat button order (E04-REQ-42). */
export const nextRepeat = (m: RepeatMode): RepeatMode =>
  m === 'off' ? 'all' : m === 'all' ? 'one' : 'off';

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
    /** Songs dropped after a rescan: `songs` keeps the current play order. */
    pruned?: boolean,
  ): void;
  play(): void;
  toggle(): void;
  next(): void;
  previous(): void;
  seekTo(positionMs: number): void;
  /** Long press on Next or Previous: one 30 s jump of song time (E04-REQ-31, 32). */
  /** True when the position moved within the same song (the "+30s" cue shows). */
  jumpForward(): boolean;
  jumpBack(): boolean;
  setShuffle(on: boolean): void;
  setRepeat(mode: RepeatMode): void;
  setRate(rate: number): void;
  /** Queue editing (story 4.3); positions are in the play order. */
  playNext(songs: LibrarySong[]): void;
  addToQueue(songs: LibrarySong[]): void;
  moveInQueue(from: number, to: number): void;
  removeFromQueue(position: number): void;
  clearUpcoming(): void;
  jumpToQueue(position: number): void;
}

/**
 * In-memory queue and current song seen by the screens. With a service
 * attached (AD-3) the engine owns the order and playhead: user actions are
 * forwarded as commands, and `mirror` copies engine state back here.
 */
export class NowPlayingStore {
  private commands: PlaybackCommands | null = null;
  /** The list as it was played, before any shuffle; tapping that list's current song changes nothing. */
  private source: string[] = [];
  private songs = new Map<string, LibrarySong>();
  private progress: PlaybackProgress = { positionMs: 0, durationMs: 0 };
  private progressListeners = new Set<() => void>();
  private state: NowPlayingState = {
    queue: [],
    currentId: null,
    playing: false,
  };
  private listeners = new Set<Listener>();
  private modes: PlaybackModes = { shuffle: false, repeat: 'off', rate: 1 };
  private modeListeners = new Set<() => void>();
  private queueView: QueueView = { ids: [], index: -1, upNext: 0 };
  private queueListeners = new Set<() => void>();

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

  getModes = (): PlaybackModes => this.modes;

  subscribeModes = (l: () => void): (() => void) => {
    this.modeListeners.add(l);
    return () => this.modeListeners.delete(l);
  };

  mirrorModes(patch: Partial<PlaybackModes>) {
    const next = { ...this.modes, ...patch };
    if (
      next.shuffle === this.modes.shuffle &&
      next.repeat === this.modes.repeat &&
      next.rate === this.modes.rate
    ) {
      return;
    }
    this.modes = next;
    this.modeListeners.forEach(l => l());
  }

  getQueueView = (): QueueView => this.queueView;

  subscribeQueueView = (l: () => void): (() => void) => {
    this.queueListeners.add(l);
    return () => this.queueListeners.delete(l);
  };

  mirrorQueueView(view: QueueView) {
    const old = this.queueView;
    if (
      old.index === view.index &&
      old.upNext === view.upNext &&
      old.ids.length === view.ids.length &&
      old.ids.every((id, i) => id === view.ids[i])
    ) {
      return;
    }
    this.queueView = view;
    this.queueListeners.forEach(l => l());
  }

  /** A song the store has seen, for queue rows. */
  songFor(trackId: string): LibrarySong | undefined {
    return this.songs.get(trackId);
  }

  /** Remembers songs so queue rows and restore can show them. */
  know(songs: LibrarySong[]) {
    this.remember(songs);
  }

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
      const sameAs = (ids: string[]) =>
        queue.length === ids.length && queue.every((id, i) => id === ids[i]);
      const same = sameAs(this.state.queue) || sameAs(this.source);
      if (!same) {
        this.source = queue;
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
    this.source = queue;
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
      this.source = ids;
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
      this.source = ids;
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
    this.source = this.source.filter(id => ok.has(id));
    const currentId = gone ? null : this.state.currentId;
    const playing = gone ? false : this.state.playing;
    this.set({ queue, currentId, playing });
    this.remember(songs);
    this.commands?.setQueue(this.queueSongs(queue), currentId, playing, true);
  }

  /** Session restore: the saved list is shown as the queue, paused. */
  restoreState(
    songs: LibrarySong[],
    queue: string[],
    original: string[],
    currentId: string,
  ) {
    this.remember(songs);
    this.source = original;
    this.set({ queue, currentId, playing: false });
  }

  /** "Play next" on songs (E04-REQ-60); with an empty player they load paused. */
  playNext(songs: LibrarySong[]) {
    this.enqueue(songs, true);
  }

  /** "Add to queue" (E04-REQ-61). */
  addToQueue(songs: LibrarySong[]) {
    this.enqueue(songs, false);
  }

  private enqueue(songs: LibrarySong[], top: boolean) {
    const ok = songs.filter(s => s.available);
    if (ok.length === 0 || !this.commands) {
      return;
    }
    this.remember(ok);
    if (this.state.currentId === null) {
      // Nothing is playing: the songs become the queue, paused (INV-3).
      const ids = ok.map(s => s.trackId);
      this.source = ids;
      this.set({ queue: ids, currentId: ids[0], playing: false });
      this.commands.setQueue(ok, ids[0], false);
      return;
    }
    if (top) {
      this.commands.playNext(ok);
    } else {
      this.commands.addToQueue(ok);
    }
  }

  moveInQueue(from: number, to: number) {
    this.commands?.moveInQueue(from, to);
  }

  removeFromQueue(position: number) {
    this.commands?.removeFromQueue(position);
  }

  clearUpcoming() {
    this.commands?.clearUpcoming();
  }

  jumpToQueue(position: number) {
    this.commands?.jumpToQueue(position);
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

  seekTo(positionMs: number) {
    if (this.commands) {
      this.commands.seekTo(positionMs);
      return;
    }
    if (this.state.currentId) {
      this.mirrorProgress({
        positionMs:
          this.progress.durationMs > 1000
            ? Math.min(
                Math.max(0, Math.round(positionMs)),
                this.progress.durationMs - 1000,
              )
            : Math.max(0, Math.round(positionMs)),
        durationMs: this.progress.durationMs,
      });
    }
  }

  jumpForward(): boolean {
    return this.commands?.jumpForward() === true;
  }

  jumpBack(): boolean {
    return this.commands?.jumpBack() === true;
  }

  setShuffle(on: boolean) {
    if (this.commands) {
      this.commands.setShuffle(on);
    } else {
      this.mirrorModes({ shuffle: on });
    }
  }

  toggleShuffle() {
    this.setShuffle(!this.modes.shuffle);
  }

  setRepeat(mode: RepeatMode) {
    if (this.commands) {
      this.commands.setRepeat(mode);
    } else {
      this.mirrorModes({ repeat: mode });
    }
  }

  cycleRepeat() {
    this.setRepeat(nextRepeat(this.modes.repeat));
  }

  setRate(rate: number) {
    const clamped = Math.min(SPEED_MAX, Math.max(SPEED_MIN, rate));
    if (this.commands) {
      this.commands.setRate(clamped);
    } else {
      this.mirrorModes({ rate: clamped });
    }
  }
}
