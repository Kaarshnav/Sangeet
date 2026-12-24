import {
  CONSECUTIVE_FAILURE_SKIP_LIMIT,
  PREVIOUS_RESTART_MS,
  SPEED_MAX,
  SPEED_MIN,
} from '../constants';
import { fileUrl, toAbsolutePath } from '../paths';
import type { FileSystem } from '../ports/FileSystem';
import type { LibrarySong } from '../ports/LibraryStore';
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

const OWN_PAUSE_ECHO_MS = 1500;
/** A pause this soon after playing counts as "was playing" for interruptions. */
const RECENTLY_PLAYING_MS = 1000;

export interface PlaybackDeps {
  engine: PlayerEngine;
  store: NowPlayingStore;
  files: Pick<FileSystem, 'statFile'>;
  documentsDir: () => Promise<string>;
  unplayable?: UnplayableRegistry;
  notice?: PlaybackNotice;
  /** Clock in ms; tests pass a fake one. */
  now?: () => number;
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

  private songs: LibrarySong[] = [];
  /** Index the listener sees: updated at once on every tap. */
  private index = -1;
  /** Index the engine was last told or reported. */
  private engineIndex = -1;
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
  }

  dispose() {
    this.unsubscribe();
    this.deps.store.attach(null);
  }

  // Commands from the store and, later, the Now Playing screen (story 4.2).

  setQueue(songs: LibrarySong[], currentId: string | null, playing: boolean) {
    const keepPosition =
      currentId !== null && currentId === this.songs[this.index]?.trackId;
    const resume = keepPosition ? this.positionMs : 0;
    this.songs = songs;
    this.index = currentId === null ? -1 : this.indexOf(currentId);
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
    this.runNav(async () => {
      if (token !== this.navToken) {
        return;
      }
      if (asked < 0) {
        this.positionMs = 0;
        this.engineIndex = -1;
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
        this.index = start;
        this.deps.store.mirror({ currentId: this.songs[start].trackId });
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
      this.engineIndex = start;
    });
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
    if (this.index < 0) {
      return;
    }
    if (this.index >= this.songs.length - 1) {
      if (this.repeat === 'all') {
        this.go(0, 1);
      } else {
        this.pause();
      }
      return;
    }
    this.go(this.index + 1, 1);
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

  seekTo(positionMs: number) {
    if (this.index < 0) {
      return;
    }
    const position = Math.max(0, Math.round(positionMs));
    this.positionMs = position;
    this.deps.store.mirrorProgress({
      positionMs: position,
      durationMs: this.deps.store.getProgress().durationMs,
    });
    this.run(() => this.deps.engine.seekTo(position));
  }

  setRate(rate: number) {
    const clamped = Math.min(SPEED_MAX, Math.max(SPEED_MIN, rate));
    this.run(() => this.deps.engine.setRate(clamped));
  }

  setRepeat(mode: RepeatMode) {
    this.repeat = mode;
    this.run(() => this.deps.engine.setRepeat(mode));
  }

  // Engine events.

  private onEvent = (event: EngineEvent) => {
    switch (event.type) {
      case 'state':
        this.onState(event.state);
        break;
      case 'progress':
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
    this.engineIndex = index;
    const at =
      trackId !== null
        ? this.indexOf(trackId)
        : index < this.songs.length
        ? index
        : -1;
    if (at < 0) {
      return;
    }
    const id = this.songs[at].trackId;
    if (this.navPending > 0) {
      // Steps of our own load or of quick taps pass through; the newest command decides.
      return;
    }
    if (id === this.songs[this.index]?.trackId) {
      return;
    }
    // The engine moved on by itself (a song ended natively): resync.
    this.index = at;
    this.positionMs = 0;
    this.deps.store.mirror({ currentId: id });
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
      await this.deps.engine.skipTo(last, 0);
      this.engineIndex = last;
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
    const at =
      trackId !== null
        ? this.indexOf(trackId)
        : engineIndex ?? this.engineIndex;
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
      await this.deps.engine.skipTo(next, 0);
      this.engineIndex = next;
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

  private indexOf(trackId: string): number {
    return this.songs.findIndex(s => s.trackId === trackId);
  }

  private moveTo(index: number) {
    this.index = index;
    this.positionMs = 0;
    this.deps.store.mirror({ currentId: this.songs[index].trackId });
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
  private go(target: number, dir: 1 | -1) {
    this.moveTo(target);
    this.intendedPlaying = true;
    this.resetNavigation();
    this.deps.store.mirror({ playing: true });
    const token = this.navToken;
    this.runNav(async () => {
      if (token !== this.navToken) {
        return;
      }
      const resolved = await this.firstPlayable(target, dir);
      if (token !== this.navToken) {
        return;
      }
      if (resolved < 0) {
        // Everything that way is missing: stay where the engine is.
        if (this.engineIndex >= 0) {
          this.moveTo(this.engineIndex);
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
      await this.deps.engine.skipTo(resolved, 0);
      this.engineIndex = resolved;
      await this.deps.engine.play();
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
