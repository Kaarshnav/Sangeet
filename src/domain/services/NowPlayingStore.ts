import type { LibrarySong } from '../ports/LibraryStore';

export interface NowPlayingState {
  /** Track ids in play order; unavailable songs are never in it (INV-4). */
  queue: string[];
  currentId: string | null;
  playing: boolean;
}

type Listener = (s: NowPlayingState) => void;

/**
 * In-memory queue and current song. This story only replaces the queue and shows
 * state; the playback engine arrives in epic 4 and will sit behind this API
 * (AD-3), so no audio starts here.
 */
export class NowPlayingStore {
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
    const queue = visible.filter(s => s.available).map(s => s.trackId);
    if (this.state.currentId === trackId) {
      // Already current: never restart (REQ-18); resume if paused. A different
      // page still replaces the queue (E03-REQ-38) and keeps the current song.
      const same =
        queue.length === this.state.queue.length &&
        queue.every((id, i) => id === this.state.queue[i]);
      if (!same || !this.state.playing) {
        this.set({ queue, currentId: trackId, playing: true });
      }
      return;
    }
    this.set({
      queue,
      currentId: trackId,
      playing: true,
    });
  }

  playAll(visible: LibrarySong[]) {
    const ids = visible.filter(s => s.available).map(s => s.trackId);
    if (ids.length > 0) {
      this.set({ queue: ids, currentId: ids[0], playing: true });
    }
  }

  shuffle(visible: LibrarySong[]) {
    const ids = visible.filter(s => s.available).map(s => s.trackId);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    if (ids.length > 0) {
      this.set({ queue: ids, currentId: ids[0], playing: true });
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
    this.set({
      queue,
      currentId: gone ? null : this.state.currentId,
      playing: gone ? false : this.state.playing,
    });
  }

  togglePlaying() {
    if (this.state.currentId) {
      this.set({ ...this.state, playing: !this.state.playing });
    }
  }

  /** Placeholder for the dock Next button; wraps at the end (arch spine). */
  next() {
    const { queue, currentId } = this.state;
    if (!currentId || queue.length === 0) {
      return;
    }
    const at = queue.indexOf(currentId);
    this.set({ ...this.state, currentId: queue[(at + 1) % queue.length] });
  }
}
