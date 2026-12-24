import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
  Event,
  PitchAlgorithm,
  State,
} from 'react-native-track-player';
import { SPEED_MAX, SPEED_MIN } from '../../domain/constants';

/**
 * Throw-away wrapper for spike S0.3 only. The real PlayerEngine port and
 * adapter arrive in epic 4 (AD-4); nothing here is reused as is.
 */
let ready: Promise<void> | undefined;

export function ensureSpikePlayer(): Promise<void> {
  ready ??= (async () => {
    try {
      await TrackPlayer.setupPlayer();
    } catch (error) {
      // Hot reload re-runs setup; an already running player is fine.
      if (!/already.*initialized/i.test(String((error as Error)?.message))) {
        throw error;
      }
    }
    await TrackPlayer.updateOptions({
      android: {
        appKilledPlaybackBehavior:
          AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
      },
      capabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
        Capability.SeekTo,
      ],
    });
  })().catch(error => {
    // Do not cache a rejected setup: the next call must retry.
    ready = undefined;
    throw error;
  });
  return ready;
}

/** Encode each path segment so '#' and '?' in file names stay part of the path. */
export function fileUrl(absolutePath: string): string {
  return `file://${absolutePath.split('/').map(encodeURIComponent).join('/')}`;
}

/** Pitch-preserving algorithm for music; shown in the harness (E01-REQ-14). */
export const SPIKE_PITCH_ALGORITHM = PitchAlgorithm.Music;
export const SPIKE_PITCH_ALGORITHM_NAME = 'Music';

export async function playFile(
  absolutePath: string,
  title: string,
): Promise<void> {
  await ensureSpikePlayer();
  await TrackPlayer.reset();
  await TrackPlayer.add({
    url: fileUrl(absolutePath),
    title,
    artist: 'Sangeet spike',
    pitchAlgorithm: SPIKE_PITCH_ALGORITHM,
  });
  await TrackPlayer.play();
}

export async function setSpikeRate(rate: number): Promise<void> {
  if (rate < SPEED_MIN || rate > SPEED_MAX) {
    throw new RangeError(`Rate must be ${SPEED_MIN} to ${SPEED_MAX}`);
  }
  await ensureSpikePlayer();
  await TrackPlayer.setRate(rate);
}

/** Remote-control service (lock screen, headphones); registered in index.js. */
export async function spikePlaybackService(): Promise<void> {
  TrackPlayer.addEventListener(Event.RemotePlay, () => TrackPlayer.play());
  TrackPlayer.addEventListener(Event.RemotePause, () => TrackPlayer.pause());
  TrackPlayer.addEventListener(Event.RemoteNext, () =>
    TrackPlayer.skipToNext(),
  );
  TrackPlayer.addEventListener(Event.RemotePrevious, () =>
    TrackPlayer.skipToPrevious(),
  );
  TrackPlayer.addEventListener(Event.RemoteSeek, e =>
    TrackPlayer.seekTo(e.position),
  );
}

export function registerSpikePlaybackService(): void {
  TrackPlayer.registerPlaybackService(() => spikePlaybackService);
}

export const spikePlayer = {
  pause: () => TrackPlayer.pause(),
  resume: () => TrackPlayer.play(),
  seekTo: (seconds: number) => TrackPlayer.seekTo(seconds),
  getProgress: () => TrackPlayer.getProgress(),
  onError: (listener: (message: string) => void) =>
    TrackPlayer.addEventListener(Event.PlaybackError, e =>
      listener(`${e.code}: ${e.message}`),
    ),
  onState: (listener: (state: string) => void) =>
    TrackPlayer.addEventListener(Event.PlaybackState, e =>
      listener(String(e.state ?? State.None)),
    ),
};
