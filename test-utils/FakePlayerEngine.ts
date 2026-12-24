import type {
  EngineErrorKind,
  EngineEvent,
  EngineListener,
  EngineTrack,
  LoadOptions,
  PlayerEngine,
  RepeatMode,
} from '../src/domain/ports/PlayerEngine';

/** In-memory engine: records commands and lets a test emit events or make songs fail. */
export class FakePlayerEngine implements PlayerEngine {
  tracks: EngineTrack[] = [];
  index = -1;
  playing = false;
  positionMs = 0;
  rate = 1;
  repeat: RepeatMode = 'off';
  calls: string[] = [];
  skips: number[] = [];
  /** Track ids that fail to play, with the kind of error. */
  failing = new Map<string, EngineErrorKind>();
  /** Makes the next `load` reject (a broken native module). */
  rejectLoad = false;
  /** Commands that reject, by name: 'seek', 'rate', 'repeat'. */
  rejects = new Set<string>();
  /** While set, seekTo waits for it: a slow command in flight. */
  seekGate: Promise<void> | null = null;
  private listeners = new Set<EngineListener>();

  subscribe(listener: EngineListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: EngineEvent) {
    [...this.listeners].forEach(l => l(event));
  }

  async load(tracks: EngineTrack[], options: LoadOptions) {
    this.calls.push('load');
    if (this.rejectLoad) {
      throw new Error('native module failed');
    }
    this.tracks = tracks;
    this.index = tracks.length ? options.startIndex : -1;
    this.positionMs = options.positionMs ?? 0;
    this.playing = options.play;
    this.arrive();
  }

  async play() {
    this.calls.push('play');
    if (this.index >= 0 && !this.failsNow()) {
      this.playing = true;
      this.emit({ type: 'state', state: 'playing' });
    }
  }

  async pause() {
    this.calls.push('pause');
    this.playing = false;
    this.emit({ type: 'state', state: 'paused' });
  }

  async seekTo(positionMs: number) {
    this.calls.push(`seek:${positionMs}`);
    await this.seekGate;
    if (this.rejects.has('seek')) {
      throw new Error('no active track');
    }
    this.positionMs = positionMs;
  }

  async skipTo(index: number, positionMs = 0) {
    this.calls.push(`skip:${index}`);
    this.skips.push(index);
    this.index = index;
    this.positionMs = positionMs;
    this.arrive();
  }

  async reorder(
    tracks: EngineTrack[],
    currentId: string,
    currentIndex?: number,
  ) {
    this.calls.push('reorder');
    this.tracks = tracks;
    this.index =
      currentIndex !== undefined && tracks[currentIndex]?.id === currentId
        ? currentIndex
        : tracks.findIndex(t => t.id === currentId);
  }

  async setRate(rate: number) {
    this.calls.push(`rate:${rate}`);
    if (this.rejects.has('rate')) {
      throw new Error('rate failed');
    }
    this.rate = rate;
  }

  async setRepeat(mode: RepeatMode) {
    this.calls.push(`repeat:${mode}`);
    this.repeat = mode;
  }

  /** Simulates the current song reaching its end on its own. */
  finishTrack() {
    if (this.repeat === 'all' && this.index === this.tracks.length - 1) {
      this.index = 0;
      this.positionMs = 0;
      this.arrive();
    } else if (this.index < this.tracks.length - 1) {
      this.index += 1;
      this.positionMs = 0;
      this.arrive();
    } else {
      this.playing = false;
      this.emit({ type: 'state', state: 'ended' });
    }
  }

  private failsNow() {
    const track = this.tracks[this.index];
    return !!track && this.failing.has(track.id);
  }

  private arrive() {
    const track = this.tracks[this.index];
    if (!track) {
      return;
    }
    this.emit({
      type: 'track-changed',
      index: this.index,
      trackId: track.id,
    });
    if (this.failing.has(track.id)) {
      this.playing = false;
      this.emit({
        type: 'error',
        kind: this.failing.get(track.id)!,
        message: 'cannot decode',
        index: this.index,
        trackId: track.id,
      });
    } else if (this.playing) {
      this.emit({ type: 'state', state: 'playing' });
    }
  }
}
