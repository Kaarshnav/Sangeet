/**
 * PlayerEngine port (AD-4): the only door to an audio library. Commands in,
 * a normalised event stream out. Positions are integer milliseconds. The
 * engine owns the play order and playhead (AD-3).
 */
export type RepeatMode = 'off' | 'all' | 'one';

export interface EngineTrack {
  /** Track id (relative path), echoed back in events. */
  id: string;
  /** Absolute file URL; built by the service, never by screens. */
  url: string;
  title: string;
  artist: string;
  album: string;
  /** File URL of the cover, or null; shown on the lock screen. */
  artworkUrl: string | null;
  durationMs: number;
}

export type EngineState =
  | 'idle'
  | 'loading'
  | 'buffering'
  | 'playing'
  | 'paused'
  | 'ended'
  | 'error';

export type EngineErrorKind = 'unplayable' | 'protected';

export type RemoteCommand = 'play' | 'pause' | 'next' | 'previous' | 'seek';

export type EngineEvent =
  | { type: 'state'; state: EngineState }
  | { type: 'progress'; positionMs: number; durationMs: number }
  | { type: 'track-changed'; index: number; trackId: string | null }
  /**
   * `index` and `trackId` name the failing track when the engine knows it
   * (from its own event order, never from a later lookup).
   */
  | {
      type: 'error';
      kind: EngineErrorKind;
      message: string;
      index: number | null;
      trackId?: string | null;
    }
  | {
      type: 'interruption';
      phase:
        | 'began'
        | 'ended'
        /** Headphones or another output went away. */
        | 'route-lost'
        /** An output appeared; must never start playback (E04-REQ-10). */
        | 'route-available';
      /** Only for `ended`: iOS says playback may resume. */
      shouldResume?: boolean;
    }
  /** Lock screen, Control Center or headphone buttons (engine registers them). */
  | { type: 'remote'; command: RemoteCommand; positionMs?: number };

export type EngineListener = (event: EngineEvent) => void;

/** Placeholder for v2 equalizer parameters; unused in v1 (AD-4). */
export interface AudioProcessing {
  readonly kind: string;
}

export interface LoadOptions {
  startIndex: number;
  positionMs?: number;
  /** False keeps the queue loaded and paused (INV-3). */
  play: boolean;
}

export interface PlayerEngine {
  /** Replaces the whole queue. An empty list clears the engine. */
  load(tracks: EngineTrack[], options: LoadOptions): Promise<void>;
  play(): Promise<void>;
  pause(): Promise<void>;
  seekTo(positionMs: number): Promise<void>;
  skipTo(index: number, positionMs?: number): Promise<void>;
  /**
   * Puts the queue in a new order around the song with `currentId` without
   * interrupting it (shuffle on and off, queue edits, AD-3). `currentIndex`
   * says which entry of `tracks` is the playing one when the song is queued
   * more than once.
   */
  reorder(
    tracks: EngineTrack[],
    currentId: string,
    currentIndex?: number,
  ): Promise<void>;
  /** Pitch is preserved (AD-4). */
  setRate(rate: number): Promise<void>;
  setRepeat(mode: RepeatMode): Promise<void>;
  subscribe(listener: EngineListener): () => void;
  /** Optional capability slot for v2; callers ignore it in v1. */
  readonly audioProcessing?: AudioProcessing;
}
