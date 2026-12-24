import TrackPlayer, {
  Capability,
  Event,
  PitchAlgorithm,
  RepeatMode as RntpRepeat,
  State,
  type Track,
} from 'react-native-track-player';
import type {
  EngineErrorKind,
  EngineEvent,
  EngineListener,
  EngineState,
  EngineTrack,
  LoadOptions,
  PlayerEngine,
  RepeatMode,
} from '../../domain/ports/PlayerEngine';

/**
 * PlayerEngine over react-native-track-player 4.1.2 (AD-4). This is the only
 * file, with SpikePlayer's harness wrapper, that imports the audio library.
 *
 * The library choice is UNPROVEN on a device (epic 1 spike S0.3 is pending):
 * FLAC, pitch-preserving speed, lock-screen progress at 1.5x and interruption
 * behaviour are unverified. If they fail, replace this class with an
 * AVAudioEngine adapter; nothing outside this folder changes.
 */

/** Pitch-preserving algorithm for music (AD-4); shown in the Debug harness. */
export const PITCH_ALGORITHM = PitchAlgorithm.Music;
export const PITCH_ALGORITHM_NAME = 'Music';

const PROTECTED = /protect|drm|fairplay|not authori[sz]ed/i;

export function classifyError(code: string, message: string): EngineErrorKind {
  return PROTECTED.test(`${code} ${message}`) ? 'protected' : 'unplayable';
}

export function mapState(
  state: string | undefined,
  playWhenReady: boolean,
): EngineState {
  switch (state) {
    case State.Playing:
      return 'playing';
    case State.Loading:
      return 'loading';
    case State.Buffering:
      return 'buffering';
    case State.Ended:
      return 'ended';
    case State.Error:
      return 'error';
    case State.Ready:
      // Ready with play requested is only a moment before Playing.
      return playWhenReady ? 'loading' : 'paused';
    case State.Paused:
    case State.Stopped:
      return 'paused';
    default:
      return 'idle';
  }
}

/** A zero or missing tag duration is left out so the real one is used (E04-REQ-03). */
const toRntp = (t: EngineTrack): Track => ({
  url: t.url,
  title: t.title,
  artist: t.artist,
  album: t.album,
  artwork: t.artworkUrl ?? undefined,
  ...(t.durationMs > 0 ? { duration: t.durationMs / 1000 } : {}),
  pitchAlgorithm: PITCH_ALGORITHM,
  id: t.id,
});

/**
 * iOS payloads differ from the typings: `playback-error` carries only
 * `{error: localizedDescription}`, and `{code, message}` arrives inside the
 * `playback-state` event when the state is "error" (RNTrackPlayer.swift,
 * handleAudioPlayerFailed and getPlaybackStateBodyKeyValues).
 */
interface IosErrorPayload {
  error?: string | { code?: string; message?: string } | null;
  code?: string;
  message?: string;
}

export function readError(payload: IosErrorPayload): {
  code: string;
  message: string;
} {
  const e = payload.error;
  if (typeof e === 'string') {
    return { code: '', message: e };
  }
  if (e && typeof e === 'object') {
    return { code: e.code ?? '', message: e.message ?? '' };
  }
  return { code: payload.code ?? '', message: payload.message ?? '' };
}

export class RntpPlayerEngine implements PlayerEngine {
  private listeners = new Set<EngineListener>();
  private ready: Promise<void> | undefined;
  private attached = false;
  private playWhenReady = false;
  /** Active queue position, kept from events in their native order. */
  private activeIndex: number | null = null;
  private queueIds: string[] = [];

  subscribe(listener: EngineListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: EngineEvent) {
    [...this.listeners].forEach(l => l(event));
  }

  /** One-time player setup; a failed setup is retried by the next command. */
  private ensureReady(): Promise<void> {
    this.ready ??= (async () => {
      try {
        await TrackPlayer.setupPlayer();
      } catch (error) {
        // Hot reload re-runs setup; an already running player is fine.
        if (!/already.*initialized/i.test(String((error as Error)?.message))) {
          throw error;
        }
      }
      await TrackPlayer.updateOptions({
        capabilities: [
          Capability.Play,
          Capability.Pause,
          Capability.SkipToNext,
          Capability.SkipToPrevious,
          Capability.SeekTo,
        ],
        progressUpdateEventInterval: 1,
      });
      this.attach();
    })().catch(error => {
      this.ready = undefined;
      throw error;
    });
    return this.ready;
  }

  /**
   * Starts forwarding library events. Called from the registered playback
   * service at start-up, so lock-screen commands work before the first song.
   */
  async start(): Promise<void> {
    this.attach();
  }

  private attach() {
    if (this.attached) {
      return;
    }
    this.attached = true;
    const on = TrackPlayer.addEventListener;
    on(Event.PlaybackState, e => {
      const state = mapState(e.state, this.playWhenReady);
      this.emit({ type: 'state', state });
      if (state === 'error') {
        this.emitError(readError(e as unknown as IosErrorPayload));
      }
    });
    on(Event.PlaybackPlayWhenReadyChanged, e => {
      this.playWhenReady = e.playWhenReady;
    });
    on(Event.PlaybackProgressUpdated, e =>
      this.emit({
        type: 'progress',
        positionMs: Math.round(e.position * 1000),
        durationMs: Math.round(e.duration * 1000),
      }),
    );
    on(Event.PlaybackActiveTrackChanged, e => {
      this.activeIndex = e.index ?? null;
      if (e.index !== undefined) {
        this.emit({
          type: 'track-changed',
          index: e.index,
          trackId: typeof e.track?.id === 'string' ? e.track.id : null,
        });
      }
    });
    on(Event.PlaybackQueueEnded, () =>
      this.emit({ type: 'state', state: 'ended' }),
    );
    on(Event.PlaybackError, e =>
      this.emitError(readError(e as unknown as IosErrorPayload)),
    );
    // On iOS the library reports interruptions as "duck" events (autoHandleInterruptions stays off,
    // so the service alone decides whether to resume).
    on(Event.RemoteDuck, e => {
      if (e.paused && !e.permanent) {
        this.emit({ type: 'interruption', phase: 'began' });
      } else if (!e.paused) {
        this.emit({ type: 'interruption', phase: 'ended', shouldResume: true });
      } else {
        this.emit({
          type: 'interruption',
          phase: 'ended',
          shouldResume: false,
        });
      }
    });
    on(Event.RemotePlay, () => this.emit({ type: 'remote', command: 'play' }));
    on(Event.RemotePause, () =>
      this.emit({ type: 'remote', command: 'pause' }),
    );
    on(Event.RemoteNext, () => this.emit({ type: 'remote', command: 'next' }));
    on(Event.RemotePrevious, () =>
      this.emit({ type: 'remote', command: 'previous' }),
    );
    on(Event.RemoteSeek, e =>
      this.emit({
        type: 'remote',
        command: 'seek',
        positionMs: Math.round(e.position * 1000),
      }),
    );
  }

  /** Blames the track the last track-changed event named, not a later lookup. */
  private emitError({ code, message }: { code: string; message: string }) {
    const index = this.activeIndex;
    this.emit({
      type: 'error',
      kind: classifyError(code, message),
      message: `${code}: ${message}`,
      index,
      trackId: index === null ? null : this.queueIds[index] ?? null,
    });
  }

  async load(tracks: EngineTrack[], options: LoadOptions) {
    await this.ensureReady();
    await TrackPlayer.reset();
    this.activeIndex = null;
    this.queueIds = tracks.map(t => t.id);
    if (tracks.length === 0) {
      this.playWhenReady = false;
      return;
    }
    await TrackPlayer.setQueue(tracks.map(toRntp));
    await TrackPlayer.skip(
      options.startIndex,
      options.positionMs ? options.positionMs / 1000 : undefined,
    );
    if (options.play) {
      this.playWhenReady = true;
      await TrackPlayer.play();
    }
  }

  async play() {
    await this.ensureReady();
    this.playWhenReady = true;
    await TrackPlayer.play();
  }

  async pause() {
    await this.ensureReady();
    this.playWhenReady = false;
    await TrackPlayer.pause();
  }

  async seekTo(positionMs: number) {
    await this.ensureReady();
    await TrackPlayer.seekTo(positionMs / 1000);
  }

  async skipTo(index: number, positionMs?: number) {
    await this.ensureReady();
    await TrackPlayer.skip(index, positionMs ? positionMs / 1000 : undefined);
  }

  async reorder(
    tracks: EngineTrack[],
    currentId: string,
    currentIndex?: number,
  ) {
    await this.ensureReady();
    const at =
      currentIndex !== undefined && tracks[currentIndex]?.id === currentId
        ? currentIndex
        : tracks.findIndex(t => t.id === currentId);
    const active = await TrackPlayer.getActiveTrackIndex();
    const queue = await TrackPlayer.getQueue();
    if (at < 0 || active === undefined || queue[active]?.id !== currentId) {
      throw new Error('the active song changed');
    }
    // Keep the playing song untouched: drop the others, then add around it.
    const others = queue.map((_, i) => i).filter(i => i !== active);
    if (others.length > 0) {
      await TrackPlayer.remove(others);
    }
    if (at > 0) {
      await TrackPlayer.add(tracks.slice(0, at).map(toRntp), 0);
    }
    if (at < tracks.length - 1) {
      await TrackPlayer.add(tracks.slice(at + 1).map(toRntp));
    }
    this.queueIds = tracks.map(t => t.id);
    this.activeIndex = at;
  }

  async setRate(rate: number) {
    await this.ensureReady();
    await TrackPlayer.setRate(rate);
  }

  async setRepeat(mode: RepeatMode) {
    await this.ensureReady();
    await TrackPlayer.setRepeatMode(
      mode === 'one'
        ? RntpRepeat.Track
        : mode === 'all'
        ? RntpRepeat.Queue
        : RntpRepeat.Off,
    );
  }
}

/** The one engine instance, shared by the app and the registered playback service. */
export const rntpEngine = new RntpPlayerEngine();

/** Registers the library's background service; call once from index.js. */
export function registerPlaybackService(): void {
  TrackPlayer.registerPlaybackService(() => () => rntpEngine.start());
}
