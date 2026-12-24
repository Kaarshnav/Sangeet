import {
  CONSECUTIVE_FAILURE_SKIP_LIMIT,
  JUMP_MS,
  PREVIOUS_RESTART_MS,
  SPEED_MAX,
  SPEED_MIN,
} from '../constants';
import { fileUrl, toAbsolutePath } from '../paths';
import type { FileSystem } from '../ports/FileSystem';
import type { LibrarySong } from '../ports/LibraryStore';
import type { SettingsStore } from '../ports/SettingsStore';
import type {
  EngineErrorKind,
  EngineEvent,
  EngineState,
  EngineTrack,
  PlayerEngine,
  RepeatMode,
} from '../ports/PlayerEngine';
import type { NowPlayingStore, PlaybackCommands } from './NowPlayingStore';
import {
  MESSAGE_LOOP_STOPPED,
  MESSAGE_PROTECTED,
  MESSAGE_PROTECTED_SKIPPED,
  MESSAGE_SKIPPED,
  MESSAGE_UNPLAYABLE,
  PlaybackNotice,
  UnplayableRegistry,
} from './playbackSignals';
import { displayAlbum, displayArtist, displayTitle } from './songs';

/** Settings key for the playback speed (E04-REQ-46). */
export const SPEED_SETTING_KEY = 'playback_speed';

/** A saved speed outside the range is clamped; garbage gives normal speed (E04-REQ-47). */
export function parseSpeed(value: string | null): number {
  const n = value === null || value.trim() === '' ? NaN : Number(value);
  return Number.isFinite(n) && n > 0
    ? Math.min(SPEED_MAX, Math.max(SPEED_MIN, n))
    : 1;
}

const OWN_PAUSE_ECHO_MS = 1500;
/** Progress events this soon after a seek finished may still be from before it. */
const SEEK_SETTLE_MS = 400;
const REORDER_ECHO_MS = 500;
/** A seek stops this far from the end. */
const SEEK_END_GUARD_MS = 1000;
/** A pause this soon after playing counts as "was playing" for interruptions. */
const RECENTLY_PLAYING_MS = 1000;

/** Position of `id` in `ids` nearest to `near`, or -1. */
function nearest(ids: string[], id: string, near: number): number {
  let best = -1;
  for (let i = 0; i < ids.length; i++) {
    if (
      ids[i] === id &&
      (best < 0 || Math.abs(i - near) < Math.abs(best - near))
    ) {
      best = i;
    }
  }
  return best;
}

export interface PlaybackDeps {
  engine: PlayerEngine;
  store: NowPlayingStore;
  files: Pick<FileSystem, 'statFile'>;
  documentsDir: () => Promise<string>;
  unplayable?: UnplayableRegistry;
  notice?: PlaybackNotice;
  /** Clock in ms; tests pass a fake one. */
  now?: () => number;
  /** Saves the playback speed; absent in tests that do not need it. */
  settings?: Pick<SettingsStore, 'getSetting' | 'setSetting'>;
  /** Random numbers in [0, 1) for shuffle; tests pass a fixed one. */
  random?: () => number;
}

/**
 * Playback rules (epic 4, story 4.1) between the screens' store and the
 * PlayerEngine. The engine owns order and playhead (AD-3); this service sends
 * commands, mirrors engine events into the store, and decides Previous, Next,
 * interruption, skip and failure behaviour. Nothing plays unless a listener
 * action asks for it (INV-3).
 */
export class PlaybackService implements PlaybackCommands {
  readonly unplayable: UnplayableRegistry;
  readonly notice: PlaybackNotice;

  /** Play order, as the engine has it. */
  private songs: LibrarySong[] = [];
  /** The list as the listener started it; shuffle off returns to it (AD-3). */
  private original: LibrarySong[] = [];
  private shuffled = false;
  /** Songs right after the current one that the listener added ("Playing next"). */
  private upNext = 0;
  private rate = 1;
  /** A saved speed not yet sent to the engine: it waits for the first play (INV-3). */
  private deferRate = false;
  /** Index the listener sees: updated at once on every tap. */
  private index = -1;
  /** Index the engine was last told or reported. */
  private engineIndex = -1;
  /** Track ids in the order the engine has them; the play order may be ahead of it while a reorder waits in the queue. */
  private engineIds: string[] = [];
  /** The listener chose a speed, so a late saved value must not replace it. */
  private rateChosen = false;
  /** Seeks in flight, and when the last one finished: older progress events are ignored. */
  private seeking = 0;
  private seekSettledAt = -Infinity;
  /** Engine track events right after a reorder are our own remove and add. */
  private reorderUntil = -Infinity;
  private positionMs = 0;
  private repeat: RepeatMode = 'off';
  private intendedPlaying = false;
  private resumeAfterInterruption = false;
  private failStreak = 0;
  private pending = 0;
  private chain: Promise<void> = Promise.resolve();
  /** Bumped by every navigation; only the newest one reaches the engine (rapid taps). */
  private navToken = 0;
  /** Navigation commands (load, skip) in flight; engine track steps are ignored meanwhile. */
  private navPending = 0;
  /** Last failure handled, so a duplicate or late error is ignored. */
  private failureHandledFor: string | null = null;
  private endHandledFor: string | null = null;
  /** Engine pauses answering our own pause stop counting as "unrequested" until then. */
  private ownPauseUntil = 0;
  /** When playback was last known active; lets an interruption that follows an unrequested pause still resume. */
  private lastActiveAt = -Infinity;
  private now: () => number;
  private unsubscribe: () => void;

  constructor(private deps: PlaybackDeps) {
    this.now = deps.now ?? Date.now;
    this.unplayable = deps.unplayable ?? new UnplayableRegistry();
    this.notice = deps.notice ?? new PlaybackNotice();
    deps.store.attach(this);
    this.unsubscribe = deps.engine.subscribe(this.onEvent);
    this.restoreSpeed();
  }

  /** Applies the saved speed; it never starts playback (INV-3). */
  private restoreSpeed() {
    const settings = this.deps.settings;
    if (!settings) {
      return;
    }
    settings.getSetting(SPEED_SETTING_KEY).then(
      value => {
        const rate = parseSpeed(value);
        if (rate !== 1 && !this.rateChosen) {
          this.useSavedRate(rate);
        }
      },
      () => {},
    );
  }

  /** Shows a saved speed now; the engine hears it when playback starts, never while paused (INV-3). */
  private useSavedRate(rate: number) {
    if (this.intendedPlaying) {
      this.setRate(rate, false);
      return;
    }
    this.rate = Math.min(SPEED_MAX, Math.max(SPEED_MIN, rate));
    this.deferRate = true;
    this.deps.store.mirrorModes({ rate: this.rate });
  }

  dispose() {
    this.unsubscribe();
    this.deps.store.attach(null);
  }

  // Commands from the store and, later, the Now Playing screen (story 4.2).

  setQueue(
    songs: LibrarySong[],
    currentId: string | null,
    playing: boolean,
    pruned = false,
  ) {
    const keepPosition =
      currentId !== null && currentId === this.songs[this.index]?.trackId;
    const resume = keepPosition ? this.positionMs : 0;
    let index: number;
    if (pruned) {
      // Songs dropped after a rescan: `songs` is already the play order.
      const keep = new Set(songs.map(x => x.trackId));
      this.original = this.original.filter(x => keep.has(x.trackId));
      const old = this.songs;
      // Keep our own entries (a song queued twice is two objects), minus the dropped ones.
      songs = old.filter(x => keep.has(x.trackId));
      const at = this.index;
      const before =
        at < 0 ? 0 : old.slice(0, at).filter(x => keep.has(x.trackId)).length;
      this.upNext =
        at < 0
          ? 0
          : old
              .slice(at + 1, at + 1 + this.upNext)
              .filter(x => keep.has(x.trackId)).length;
      index =
        currentId === null
          ? -1
          : songs[before]?.trackId === currentId
          ? before
          : songs.findIndex(x => x.trackId === currentId);
    } else {
      this.original = songs;
      this.upNext = 0;
      if (this.shuffled && currentId !== null) {
        songs = this.shuffleAround(songs, currentId);
        this.deps.store.mirror({ queue: songs.map(x => x.trackId) });
      }
      index =
        currentId === null ? -1 : songs.findIndex(x => x.trackId === currentId);
    }
    this.songs = songs;
    this.index = index;
    this.begin(playing, resume, keepPosition);
  }

  /** Loads the song at `index` into the engine; paused unless `playing`. */
  private begin(playing: boolean, resume: number, keepPosition: boolean) {
    this.resetNavigation();
    this.intendedPlaying = playing && this.index >= 0;
    const token = this.navToken;
    const asked = this.index;
    if (!keepPosition) {
      // A new song starts at 0:00 with its own length (E04-REQ-11).
      this.positionMs = 0;
      this.deps.store.mirrorProgress({
        positionMs: 0,
        durationMs: this.songs[asked]?.durationMs ?? 0,
      });
    }
    this.publishQueue();
    this.runNav(async () => {
      if (token !== this.navToken) {
        return;
      }
      if (asked < 0) {
        this.positionMs = 0;
        this.engineIndex = -1;
        this.engineIds = [];
        this.deps.store.mirrorProgress({ positionMs: 0, durationMs: 0 });
        await this.deps.engine.load([], { startIndex: 0, play: false });
        return;
      }
      const start = await this.firstPlayable(asked, 1);
      if (token !== this.navToken) {
        return;
      }
      if (start < 0) {
        this.intendedPlaying = false;
        this.deps.store.mirror({ playing: false });
        return;
      }
      if (start !== asked) {
        // The tapped song's file is gone: skip it without a message (E04-REQ-18).
        this.setIndex(start);
        this.deps.store.mirror({ currentId: this.songs[start].trackId });
        this.publishQueue();
      }
      const tracks = await this.buildTracks();
      if (token !== this.navToken) {
        return;
      }
      await this.deps.engine.load(tracks, {
        startIndex: start,
        positionMs: start === asked ? resume : 0,
        play: this.intendedPlaying,
      });
      this.markEngine(tracks, tracks[start].id, start);
      await this.applyRate();
    });
  }

  /** Moves the current index; "Playing next" songs passed on the way are used up. */
  private setIndex(next: number) {
    const d = next - this.index;
    if (this.index >= 0 && next >= 0) {
      this.upNext =
        d > 0 ? Math.max(0, this.upNext - d) : d < 0 ? 0 : this.upNext;
    }
    this.index = next;
  }

  private publishQueue() {
    this.deps.store.mirrorQueueView({
      ids: this.songs.map(x => x.trackId),
      index: this.index,
      upNext: this.upNext,
    });
  }

  /** Remembers the order the engine now has and which song it is on. */
  private markEngine(tracks: EngineTrack[], currentId: string, at?: number) {
    this.engineIds = tracks.map(t => t.id);
    this.engineIndex =
      at !== undefined && this.engineIds[at] === currentId
        ? at
        : this.engineIds.indexOf(currentId);
  }

  /** Engine position of a song in the play order; the nearest copy when it is queued twice. */
  private slot(songIndex: number): number {
    const id = this.songs[songIndex].trackId;
    if (this.engineIds[songIndex] === id) {
      return songIndex;
    }
    const at = nearest(this.engineIds, id, songIndex);
    return at >= 0 ? at : songIndex;
  }

  play() {
    if (this.index < 0) {
      return;
    }
    this.intendedPlaying = true;
    this.resumeAfterInterruption = false;
    this.failStreak = 0;
    this.failureHandledFor = null;
    this.endHandledFor = null;
    this.deps.store.mirror({ playing: true });
    if (this.deferRate) {
      this.deferRate = false;
      this.run(() => this.deps.engine.setRate(this.rate));
    }
    this.run(() => this.deps.engine.play(), true);
  }

  pause() {
    this.intendedPlaying = false;
    this.lastActiveAt = -Infinity;
    this.resumeAfterInterruption = false;
    this.deps.store.mirror({ playing: false });
    this.enginePause();
  }

  /** Every pause we send, so its late "paused" echo is not mistaken for iOS pausing us. */
  private enginePause() {
    this.ownPauseUntil = this.now() + OWN_PAUSE_ECHO_MS;
    this.run(() => this.deps.engine.pause());
  }

  /** Bumps the navigation token and forgets per-song failure and end markers. */
  private resetNavigation() {
    this.navToken += 1;
    this.failStreak = 0;
    this.failureHandledFor = null;
    this.endHandledFor = null;
    this.resumeAfterInterruption = false;
  }

  toggle() {
    if (this.intendedPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  /** Next plays the next song; on the last it stays, paused, unless repeat is all (E04-REQ-14, 15). */
  next() {
    this.advance(true);
  }

  /** `play` false keeps a paused player paused (a jump past the end while paused). */
  private advance(play: boolean) {
    if (this.index < 0) {
      return;
    }
    if (this.index >= this.songs.length - 1) {
      if (this.repeat === 'all') {
        if (this.shuffled && this.songs.length > 1) {
          const last = this.songs[this.index].trackId;
          this.reshuffleWrap(
            play,
            last,
            this.engineIds[this.engineIndex] ?? last,
          );
        } else {
          this.go(0, 1, play);
        }
      } else {
        this.pause();
      }
      return;
    }
    this.go(this.index + 1, 1, play);
  }

  /** Within 3 s the previous song, later a restart; on the first song, 0:00 (E04-REQ-11..13). */
  previous() {
    if (this.index < 0) {
      return;
    }
    if (this.positionMs > PREVIOUS_RESTART_MS || this.index === 0) {
      this.restart();
    } else {
      this.go(this.index - 1, -1);
    }
  }

  /**
   * Moves to a position at once for the screens and asks the engine. Not
   * within the last second, so a tap on the far edge does not end the song.
   * Returns the position, or null with no song.
   */
  seekTo(positionMs: number): number | null {
    if (this.index < 0) {
      return null;
    }
    const duration =
      this.deps.store.getProgress().durationMs ||
      this.songs[this.index].durationMs;
    let position = Math.max(0, Math.round(positionMs));
    if (duration > SEEK_END_GUARD_MS) {
      position = Math.min(position, duration - SEEK_END_GUARD_MS);
    }
    this.positionMs = position;
    this.deps.store.mirrorProgress({
      positionMs: position,
      durationMs: this.deps.store.getProgress().durationMs,
    });
    this.seeking += 1;
    this.run(async () => {
      try {
        await this.deps.engine.seekTo(position);
      } finally {
        this.seeking -= 1;
        this.seekSettledAt = this.now();
      }
    });
    return position;
  }

  /**
   * One 30 s jump forward in song time; past the end it goes on (E04-REQ-31,
   * 33, 35, 36). True only when the position moved within the same song.
   */
  jumpForward(): boolean {
    if (this.index < 0) {
      return false;
    }
    const duration =
      this.deps.store.getProgress().durationMs ||
      this.songs[this.index].durationMs;
    const target = this.positionMs + JUMP_MS;
    if (duration <= 0 || target < duration) {
      const before = this.positionMs;
      return this.seekTo(target) !== before;
    }
    const wasPlaying = this.intendedPlaying;
    if (this.index >= this.songs.length - 1 && this.repeat !== 'all') {
      // Like a song ending on its own: stay on the last song at 0:00, paused.
      this.pause();
      this.restart();
      return false;
    }
    this.advance(wasPlaying);
    return false;
  }

  /** One 30 s jump back, not before 0:00 (E04-REQ-32). True only when the position moved. */
  jumpBack(): boolean {
    if (this.index < 0 || this.positionMs <= 0) {
      return false;
    }
    return this.seekTo(Math.max(0, this.positionMs - JUMP_MS)) !== null;
  }

  setRate(rate: number, save = true) {
    const clamped = Math.min(SPEED_MAX, Math.max(SPEED_MIN, rate));
    this.rate = clamped;
    this.deferRate = false;
    this.deps.store.mirrorModes({ rate: clamped });
    this.run(() => this.deps.engine.setRate(clamped));
    if (save) {
      this.rateChosen = true;
      this.deps.settings
        ?.setSetting(SPEED_SETTING_KEY, String(clamped))
        .catch(() => {});
    }
  }

  /** Re-applies a non-normal speed after a load; a failure keeps playing at the old speed. */
  private async applyRate() {
    if (this.deferRate && !this.intendedPlaying) {
      return;
    }
    this.deferRate = false;
    if (this.rate !== 1) {
      try {
        await this.deps.engine.setRate(this.rate);
      } catch {
        // keep going
      }
    }
  }

  setRepeat(mode: RepeatMode) {
    this.repeat = mode;
    this.deps.store.mirrorModes({ repeat: mode });
    this.run(() => this.deps.engine.setRepeat(mode));
  }

  /**
   * On: the current song stays first and the rest play in random order. Off:
   * the original order returns, from the current song (E04-REQ-39, 40).
   */
  setShuffle(on: boolean) {
    if (on === this.shuffled) {
      return;
    }
    this.shuffled = on;
    this.deps.store.mirrorModes({ shuffle: on });
    const current = this.songs[this.index];
    if (!current) {
      return;
    }
    // Songs the listener added stay right after the current one either way.
    const run = this.songs.slice(this.index + 1, this.index + 1 + this.upNext);
    if (on) {
      // The current song is not upcoming again, wherever its entry came from.
      const rest = [...this.original];
      const at = rest.includes(current)
        ? rest.indexOf(current)
        : rest.findIndex(x => x.trackId === current.trackId);
      if (at >= 0) {
        rest.splice(at, 1);
      }
      this.shuffleInPlace(rest);
      this.applyOrder([current, ...run, ...rest], 0, run.length);
      return;
    }
    // Back to the original order; a listener-added current song takes the place of its library copy.
    const base = [...this.original];
    let at = base.indexOf(current);
    if (at < 0) {
      at = base.findIndex(x => x.trackId === current.trackId);
      if (at >= 0) {
        base[at] = current;
      } else {
        base.push(current);
        at = base.length - 1;
      }
    }
    this.original = base;
    this.applyOrder(
      [...base.slice(0, at + 1), ...run, ...base.slice(at + 1)],
      at,
      run.length,
    );
  }

  private shuffleAround(list: LibrarySong[], currentId: string): LibrarySong[] {
    const first = list.find(x => x.trackId === currentId);
    const rest = list.filter(x => x.trackId !== currentId);
    this.shuffleInPlace(rest);
    return first ? [first, ...rest] : rest;
  }

  private shuffleInPlace(list: LibrarySong[]) {
    const random = this.deps.random ?? Math.random;
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }

  /**
   * New order, in effect at once for Next and the screens. The engine follows
   * in the same command queue as navigation, around the song it is on, and
   * falls back to a reload if it cannot reorder.
   */
  private applyOrder(order: LibrarySong[], index: number, upNext: number) {
    this.songs = order;
    this.index = index;
    this.upNext = upNext;
    this.deps.store.mirror({ queue: order.map(x => x.trackId) });
    this.publishQueue();
    this.runNav(async () => {
      const onId = this.engineIds[this.engineIndex];
      if (!onId) {
        return;
      }
      const tracks = await this.buildTracks();
      const ids = tracks.map(t => t.id);
      const at =
        ids[this.index] === onId ? this.index : nearest(ids, onId, this.index);
      this.reorderUntil = this.now() + REORDER_ECHO_MS;
      try {
        await this.deps.engine.reorder(tracks, onId, at);
      } catch {
        await this.deps.engine.load(tracks, {
          startIndex: Math.max(0, at),
          positionMs: this.positionMs,
          play: this.intendedPlaying,
        });
        await this.applyRate();
      }
      this.markEngine(tracks, onId, at);
      this.reorderUntil = this.now() + REORDER_ECHO_MS;
    });
  }

  // Queue editing (story 4.3). Positions are in the play order.

  /** Puts songs at the top of "Playing next" (E04-REQ-60). */
  playNext(added: LibrarySong[]) {
    this.insert(added, this.index + 1);
  }

  /** Puts songs at the end of "Playing next" (E04-REQ-61); the same song may be queued again (E04-REQ-62). */
  addToQueue(added: LibrarySong[]) {
    this.insert(added, this.index + 1 + this.upNext);
  }

  private insert(added: LibrarySong[], at: number) {
    const ok = added.filter(s => s.available);
    if (ok.length === 0 || this.index < 0) {
      return;
    }
    // Each queued entry is its own object, so a song queued twice stays two entries.
    const entries = ok.map(x => ({ ...x }));
    this.edit(
      [...this.songs.slice(0, at), ...entries, ...this.songs.slice(at)],
      this.index,
      this.upNext + ok.length,
    );
  }

  /** Applies an edited order; without shuffle the original list follows it. */
  private edit(order: LibrarySong[], index: number, upNext: number) {
    if (!this.shuffled) {
      this.original = order.filter((_, i) => i <= index || i > index + upNext);
    }
    this.applyOrder(order, index, upNext);
  }

  /** Drag, or Move up, Move down, Move to top, of an upcoming song (E04-REQ-58, 69). */
  moveInQueue(from: number, to: number) {
    const n = this.songs.length;
    if (
      this.index < 0 ||
      from <= this.index ||
      to <= this.index ||
      from >= n ||
      to >= n ||
      from === to
    ) {
      return;
    }
    const runEnd = this.index + this.upNext;
    const fromIn = from <= runEnd;
    const order = [...this.songs];
    const [moved] = order.splice(from, 1);
    // The group follows where the row lands; the first place is always "Playing next".
    const toIn = to <= runEnd || to === this.index + 1;
    let entry = moved;
    if (this.shuffled && fromIn !== toIn) {
      if (toIn) {
        // A "Next from" song becomes a listener-added one: it leaves the original list.
        entry = { ...moved };
        this.dropFromOriginal([moved]);
      } else {
        // A listener-added song becomes a "Next from" one: shuffle off must still find it.
        this.addToOriginal(moved);
      }
    }
    order.splice(to, 0, entry);
    this.edit(
      order,
      this.index,
      this.upNext - (fromIn ? 1 : 0) + (toIn ? 1 : 0),
    );
  }

  /** Removes an upcoming song, or the current one, which plays the next song (E04-REQ-63). */
  removeFromQueue(position: number) {
    if (
      position < 0 ||
      position >= this.songs.length ||
      position < this.index
    ) {
      return;
    }
    if (position === this.index) {
      this.removeCurrent();
      return;
    }
    const inRun = position <= this.index + this.upNext;
    const order = [...this.songs];
    const [gone] = order.splice(position, 1);
    if (this.shuffled) {
      this.dropFromOriginal([gone]);
    }
    this.edit(order, this.index, this.upNext - (inRun ? 1 : 0));
  }

  /** Upcoming songs go; the current one keeps playing (E04-REQ-64). */
  clearUpcoming() {
    if (this.index < 0 || this.index >= this.songs.length - 1) {
      return;
    }
    if (this.shuffled) {
      this.dropFromOriginal(this.songs.slice(this.index + 1));
    }
    this.edit(this.songs.slice(0, this.index + 1), this.index, 0);
  }

  /** Tapping a queue row plays that song (E04-REQ-57). */
  jumpToQueue(position: number) {
    if (
      this.index < 0 ||
      position === this.index ||
      position < 0 ||
      position >= this.songs.length
    ) {
      return;
    }
    this.go(position, 1);
  }

  /** Takes these very entries out of the original list; a copy added by the listener is not in it. */
  private dropFromOriginal(entries: LibrarySong[]) {
    const gone = new Set(entries);
    this.original = this.original.filter(x => !gone.has(x));
  }

  /** Puts an entry that stopped being "Playing next" into the original list, after the current song. */
  private addToOriginal(entry: LibrarySong) {
    const current = this.songs[this.index];
    let at = this.original.indexOf(current);
    if (at < 0) {
      at = this.original.findIndex(x => x.trackId === current?.trackId);
    }
    const rest = [...this.original];
    rest.splice(at < 0 ? rest.length : at + 1, 0, entry);
    this.original = rest;
  }

  private removeCurrent() {
    const gone = this.songs[this.index];
    const order = [...this.songs];
    order.splice(this.index, 1);
    let next = this.index;
    let upNext = Math.max(0, this.upNext - 1);
    let playing = this.intendedPlaying;
    if (this.shuffled) {
      this.dropFromOriginal([gone]);
    }
    if (order.length === 0) {
      next = -1;
      upNext = 0;
    } else if (next >= order.length) {
      // No song after it: wrap with repeat all, else wait on the one before.
      next = this.repeat === 'all' ? 0 : order.length - 1;
      upNext = 0;
      playing = this.repeat === 'all' && playing;
    }
    if (!this.shuffled) {
      this.original = order.filter((_, i) => i <= next || i > next + upNext);
    }
    this.songs = order;
    this.index = next;
    this.upNext = upNext;
    this.deps.store.mirror({
      queue: order.map(x => x.trackId),
      currentId: next < 0 ? null : order[next].trackId,
      playing: playing && next >= 0,
    });
    this.begin(playing, 0, false);
  }

  /** What the session snapshot needs (AD-10). */
  getSession(): {
    order: string[];
    original: string[];
    index: number;
    upNext: number;
    positionMs: number;
  } {
    return {
      positionMs: this.positionMs,
      order: this.songs.map(x => x.trackId),
      original: this.original.map(x => x.trackId),
      index: this.index,
      upNext: this.upNext,
    };
  }

  /**
   * Puts a saved session back, paused at its position (E04-REQ-71, 72). The
   * songs are already checked against the library and the disk.
   */
  restore(r: {
    songs: LibrarySong[];
    original: LibrarySong[];
    index: number;
    upNext: number;
    positionMs: number;
    shuffle: boolean;
    repeat: RepeatMode;
    rate: number;
  }) {
    const song = r.songs[r.index];
    if (!song || this.index >= 0) {
      return;
    }
    // Every entry is its own object: original ones are shared with the original list, listener-added ones are copies.
    const pool = r.original.map(x => ({ ...x }));
    this.original = pool;
    const free = [...pool];
    this.songs = r.songs.map((x, i) => {
      if (i > r.index && i <= r.index + r.upNext) {
        return { ...x };
      }
      const at = free.findIndex(y => y.trackId === x.trackId);
      return at >= 0 ? free.splice(at, 1)[0] : { ...x };
    });
    this.index = r.index;
    this.upNext = r.upNext;
    this.shuffled = r.shuffle;
    this.repeat = r.repeat;
    if (!this.rateChosen) {
      this.rate = Math.min(SPEED_MAX, Math.max(SPEED_MIN, r.rate));
      this.deferRate = this.rate !== 1;
    }
    // A position past the end of a changed file starts the song again (E04-REQ-75).
    const position =
      r.positionMs > 0 &&
      (song.durationMs <= 0 || r.positionMs < song.durationMs)
        ? r.positionMs
        : 0;
    this.positionMs = position;
    this.deps.store.mirrorModes({
      shuffle: r.shuffle,
      repeat: r.repeat,
      rate: this.rate,
    });
    this.deps.store.mirror({
      queue: this.songs.map(x => x.trackId),
      currentId: song.trackId,
      playing: false,
    });
    this.deps.store.mirrorProgress({
      positionMs: position,
      durationMs: song.durationMs,
    });
    this.begin(false, position, true);
    if (r.repeat !== 'off') {
      this.run(() => this.deps.engine.setRepeat(r.repeat));
    }
  }

  /**
   * Repeat all with shuffle reached the end: a new random cycle whose first
   * song is not the one just played. `engineOn` is the song the engine is on
   * (the last one, or the first of the old cycle after a native wrap).
   */
  private reshuffleWrap(play: boolean, lastId: string, engineOn: string) {
    const order = [...this.original];
    this.shuffleInPlace(order);
    if (order.length > 1 && order[0].trackId === lastId) {
      [order[0], order[1]] = [order[1], order[0]];
    }
    this.songs = order;
    this.index = 0;
    this.upNext = 0;
    this.positionMs = 0;
    this.intendedPlaying = play;
    this.resetNavigation();
    this.deps.store.mirror({
      queue: order.map(x => x.trackId),
      currentId: order[0].trackId,
      playing: play,
    });
    this.publishQueue();
    this.deps.store.mirrorProgress({
      positionMs: 0,
      durationMs: order[0].durationMs,
    });
    const token = this.navToken;
    this.runNav(async () => {
      if (token !== this.navToken) {
        return;
      }
      // Missing files are skipped silently (INV-4).
      const start = await this.firstPlayable(0, 1);
      if (token !== this.navToken) {
        return;
      }
      if (start < 0) {
        this.intendedPlaying = false;
        this.deps.store.mirror({ playing: false });
        return;
      }
      if (start !== 0) {
        this.moveTo(start);
      }
      const startId = order[start].trackId;
      const tracks = await this.buildTracks();
      this.reorderUntil = this.now() + REORDER_ECHO_MS;
      try {
        await this.deps.engine.reorder(tracks, engineOn);
      } catch {
        await this.deps.engine.load(tracks, {
          startIndex: start,
          play,
        });
        await this.applyRate();
        this.markEngine(tracks, startId);
        return;
      }
      this.markEngine(tracks, engineOn);
      if (startId !== engineOn) {
        await this.deps.engine.skipTo(this.slot(start), 0);
        this.markEngine(tracks, startId);
      }
      if (play) {
        await this.deps.engine.play();
      }
    });
  }

  // Engine events.

  private onEvent = (event: EngineEvent) => {
    switch (event.type) {
      case 'state':
        this.onState(event.state);
        break;
      case 'progress':
        if (
          this.seeking > 0 ||
          this.now() < this.seekSettledAt + SEEK_SETTLE_MS
        ) {
          // From before the seek: keep the position the listener sees.
          break;
        }
        if (this.intendedPlaying) {
          this.lastActiveAt = this.now();
        }
        this.positionMs = event.positionMs;
        this.deps.store.mirrorProgress({
          positionMs: event.positionMs,
          durationMs: event.durationMs,
        });
        if (event.positionMs > 0) {
          this.failStreak = 0;
        }
        break;
      case 'track-changed':
        this.onTrackChanged(event.index, event.trackId);
        break;
      case 'error':
        this.onError(event.index, event.trackId ?? null, event.kind);
        break;
      case 'interruption':
        this.onInterruption(event.phase, event.shouldResume === true);
        break;
      case 'remote':
        this.onRemote(event.command, event.positionMs);
        break;
    }
  };

  private onState(state: EngineState) {
    const echoOfOwnPause = this.now() < this.ownPauseUntil;
    switch (state) {
      case 'playing':
        if (echoOfOwnPause && !this.intendedPlaying) {
          // Late "playing" from before our pause; the pause is on its way.
          break;
        }
        this.intendedPlaying = true;
        this.lastActiveAt = this.now();
        this.deps.store.mirror({ playing: true });
        break;
      case 'loading':
      case 'buffering':
        this.deps.store.mirror({ playing: this.intendedPlaying });
        break;
      case 'paused':
        // A pause nobody asked for (iOS, a route change): follow it.
        if (this.pending === 0 && !echoOfOwnPause && this.intendedPlaying) {
          this.lastActiveAt = this.now();
          this.intendedPlaying = false;
          this.deps.store.mirror({ playing: false });
        }
        break;
      case 'ended':
        this.onQueueEnded();
        break;
      default:
        break;
    }
  }

  private onTrackChanged(index: number, trackId: string | null) {
    // The id comes from the event, or from the order the engine has; never from
    // a position in the play order, which can be ahead of the engine's.
    const id = trackId ?? this.engineIds[index] ?? null;
    const at =
      id === null
        ? -1
        : this.songs[index]?.trackId === id && this.engineIds[index] === id
        ? index
        : this.indexOf(id, this.index + 1);
    if (at < 0 || this.navPending > 0 || this.now() < this.reorderUntil) {
      // Steps of our own load, skip or reorder pass through; the newest command decides.
      return;
    }
    this.engineIndex = index;
    if (at === this.index) {
      return;
    }
    // The engine moved on by itself (a song ended natively): resync.
    const lastId = this.songs[this.index]?.trackId;
    const wrapped =
      this.shuffled &&
      this.repeat === 'all' &&
      this.index === this.songs.length - 1 &&
      this.songs.length > 1 &&
      id === this.engineIds[0];
    if (wrapped) {
      // A shuffled repeat-all cycle ended natively: a full new shuffle (E04-REQ-44).
      this.reshuffleWrap(true, lastId, id);
      return;
    }
    this.setIndex(at);
    this.positionMs = 0;
    this.deps.store.mirror({ currentId: id });
    this.publishQueue();
    this.deps.store.mirrorProgress({
      positionMs: 0,
      durationMs: this.songs[at].durationMs,
    });
  }

  /** Last song ended with repeat off: stay on it, paused at 0:00 (E04-REQ-16). Once per song. */
  private onQueueEnded() {
    const last = this.songs.length - 1;
    if (last < 0 || this.navPending > 0 || this.index !== last) {
      return;
    }
    const id = this.songs[last].trackId;
    if (this.endHandledFor === id) {
      return;
    }
    this.endHandledFor = id;
    this.positionMs = 0;
    this.intendedPlaying = false;
    const token = this.navToken;
    this.deps.store.mirror({ playing: false });
    this.deps.store.mirrorProgress({
      positionMs: 0,
      durationMs: this.songs[last].durationMs,
    });
    this.ownPauseUntil = this.now() + OWN_PAUSE_ECHO_MS;
    this.run(async () => {
      if (token !== this.navToken) {
        return;
      }
      await this.deps.engine.pause();
      await this.deps.engine.skipTo(this.slot(last), 0);
      this.engineIndex = this.slot(last);
    });
  }

  private onInterruption(
    phase: 'began' | 'ended' | 'route-lost' | 'route-available',
    shouldResume: boolean,
  ) {
    switch (phase) {
      case 'began':
        // Remember if it was playing; two began events must not forget that.
        // iOS may pause us before the duck event arrives, so a very recent play counts too.
        this.resumeAfterInterruption =
          this.resumeAfterInterruption ||
          this.intendedPlaying ||
          this.now() - this.lastActiveAt < RECENTLY_PLAYING_MS;
        this.intendedPlaying = false;
        this.deps.store.mirror({ playing: false });
        this.enginePause();
        break;
      case 'ended':
        if (shouldResume && this.resumeAfterInterruption && this.index >= 0) {
          this.resumeAfterInterruption = false;
          this.play();
        } else {
          this.resumeAfterInterruption = false;
        }
        break;
      case 'route-lost':
        this.pause();
        break;
      default:
        // route-available: plugging in never starts playback (E04-REQ-10).
        break;
    }
  }

  private onRemote(command: string, positionMs?: number) {
    switch (command) {
      case 'play':
        this.play();
        break;
      case 'pause':
        this.pause();
        break;
      case 'next':
        this.next();
        break;
      case 'previous':
        this.previous();
        break;
      case 'seek':
        if (positionMs !== undefined) {
          this.seekTo(positionMs);
        }
        break;
    }
  }

  // Failures (INV-4, INV-5).

  private onError(
    engineIndex: number | null,
    trackId: string | null,
    kind: EngineErrorKind,
  ) {
    const failedId =
      trackId ?? this.engineIds[engineIndex ?? this.engineIndex] ?? null;
    const at = failedId === null ? -1 : this.indexOf(failedId, this.index);
    const song = this.songs[at];
    // Stale first: an error about a song the listener left, or a duplicate or
    // late repeat, must not mark songs or grow the failure count.
    if (
      !song ||
      song.trackId !== this.songs[this.index]?.trackId ||
      this.failureHandledFor === song.trackId
    ) {
      return;
    }
    this.failureHandledFor = song.trackId;
    const failed = at;
    const token = this.navToken;
    this.runNav(async () => {
      const present = await this.exists(song.trackId);
      if (token !== this.navToken) {
        return;
      }
      if (present) {
        this.unplayable.add(song.trackId);
        this.failStreak += 1;
      }
      if (present && this.failStreak >= CONSECUTIVE_FAILURE_SKIP_LIMIT) {
        this.failStreak = 0;
        await this.stop(MESSAGE_LOOP_STOPPED);
        return;
      }
      let next = await this.firstPlayable(failed + 1, 1);
      if (next < 0 && this.repeat === 'all' && failed > 0) {
        next = await this.firstPlayable(0, 1);
      }
      if (token !== this.navToken) {
        return;
      }
      if (next < 0 || next === failed) {
        await this.stop(
          present
            ? kind === 'protected'
              ? MESSAGE_PROTECTED
              : MESSAGE_UNPLAYABLE
            : null,
        );
        return;
      }
      if (present) {
        this.notice.show(
          kind === 'protected' ? MESSAGE_PROTECTED_SKIPPED : MESSAGE_SKIPPED,
        );
      }
      this.moveTo(next);
      await this.deps.engine.skipTo(this.slot(next), 0);
      this.engineIndex = this.slot(next);
      if (this.intendedPlaying) {
        await this.deps.engine.play();
      }
    });
  }

  /** Pauses on the current song and optionally tells the listener why. */
  private async stop(message: string | null) {
    this.intendedPlaying = false;
    this.deps.store.mirror({ playing: false });
    if (message) {
      this.notice.show(message);
    }
    this.ownPauseUntil = this.now() + OWN_PAUSE_ECHO_MS;
    await this.deps.engine.pause();
  }

  // Helpers.

  /** The song's position; the copy nearest `near` when it is queued more than once. */
  private indexOf(trackId: string, near = -1): number {
    if (near < 0) {
      return this.songs.findIndex(s => s.trackId === trackId);
    }
    if (this.songs[near]?.trackId === trackId) {
      return near;
    }
    return nearest(
      this.songs.map(s => s.trackId),
      trackId,
      near,
    );
  }

  private moveTo(index: number) {
    this.setIndex(index);
    this.positionMs = 0;
    this.deps.store.mirror({ currentId: this.songs[index].trackId });
    this.publishQueue();
    this.deps.store.mirrorProgress({
      positionMs: 0,
      durationMs: this.songs[index].durationMs,
    });
  }

  private restart() {
    this.positionMs = 0;
    this.deps.store.mirrorProgress({
      positionMs: 0,
      durationMs: this.deps.store.getProgress().durationMs,
    });
    this.run(() => this.deps.engine.seekTo(0));
  }

  /** Goes to a song at once for the screens; the engine hears only the newest tap. */
  private go(target: number, dir: 1 | -1, play = true) {
    const targetId = this.songs[target].trackId;
    this.moveTo(target);
    this.intendedPlaying = play;
    this.resetNavigation();
    this.deps.store.mirror({ playing: play });
    const token = this.navToken;
    this.runNav(async () => {
      if (token !== this.navToken) {
        return;
      }
      // Found by id: a shuffle toggled meanwhile has reordered the songs.
      const from = this.indexOf(targetId, target);
      if (from < 0) {
        return;
      }
      target = from;
      const resolved = await this.firstPlayable(from, dir);
      if (token !== this.navToken) {
        return;
      }
      if (resolved < 0) {
        // Everything that way is missing: stay where the engine is.
        const on = this.indexOf(this.engineIds[this.engineIndex] ?? '');
        if (on >= 0) {
          this.moveTo(on);
        }
        if (dir === 1) {
          this.pause();
        } else {
          this.restart();
        }
        return;
      }
      if (resolved !== target) {
        this.moveTo(resolved);
      }
      await this.deps.engine.skipTo(this.slot(resolved), 0);
      this.engineIndex = this.slot(resolved);
      if (play) {
        await this.deps.engine.play();
      }
    });
  }

  private async exists(trackId: string): Promise<boolean> {
    try {
      return (await this.deps.files.statFile(trackId)) !== null;
    } catch {
      // Unknown: let the engine decide, it reports a real failure.
      return true;
    }
  }

  /** First song from `from` in direction `dir` whose file is on disk, or -1 (INV-4). */
  private async firstPlayable(from: number, dir: 1 | -1): Promise<number> {
    for (let i = from; i >= 0 && i < this.songs.length; i += dir) {
      if (await this.exists(this.songs[i].trackId)) {
        return i;
      }
    }
    return -1;
  }

  private async buildTracks(): Promise<EngineTrack[]> {
    const docs = await this.deps.documentsDir();
    return this.songs.map(s => ({
      id: s.trackId,
      url: fileUrl(toAbsolutePath(docs, s.trackId)),
      title: displayTitle(s),
      artist: displayArtist(s),
      album: displayAlbum(s),
      artworkUrl: s.artPath
        ? s.artPath.startsWith('file://')
          ? s.artPath
          : fileUrl(s.artPath)
        : null,
      durationMs: s.durationMs,
    }));
  }

  /**
   * Engine commands run one after another and a failure never crashes the app
   * (INV-5). Only a failure that loads or plays a song counts as that song
   * being unplayable; a failed seek, rate or repeat keeps the state.
   */
  private run(task: () => Promise<void>, critical = false) {
    this.pending += 1;
    this.chain = this.chain
      .then(task)
      .catch(() => {
        if (critical) {
          this.intendedPlaying = false;
          this.deps.store.mirror({ playing: false });
          this.notice.show(MESSAGE_UNPLAYABLE);
        }
      })
      .then(() => {
        this.pending -= 1;
      });
  }

  /** A load or skip: counted so engine steps in between are not mistaken for a native advance. */
  private runNav(task: () => Promise<void>) {
    this.navPending += 1;
    this.run(async () => {
      try {
        await task();
      } finally {
        this.navPending -= 1;
      }
    }, true);
  }

  /** Resolves when every command so far has run; for tests and shutdown. */
  idle(): Promise<void> {
    return this.chain;
  }
}
