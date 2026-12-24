import { SPEED_MAX, SPEED_MIN } from '../../domain/constants';
import { fileUrl } from '../../domain/paths';
import { PITCH_ALGORITHM_NAME, rntpEngine } from './RntpPlayerEngine';

/**
 * Debug harness wrapper for spike S0.3 (Playback tab). It is a thin layer over
 * the real engine so the harness exercises the same adapter as the app. It also
 * answers lock-screen commands for the single harness track.
 */
export { fileUrl };
export const SPIKE_PITCH_ALGORITHM_NAME = PITCH_ALGORITHM_NAME;

let lastPositionMs = 0;
let lastDurationMs = 0;
let wired = false;

function wire() {
  if (wired) {
    return;
  }
  wired = true;
  rntpEngine.subscribe(e => {
    if (e.type === 'progress') {
      lastPositionMs = e.positionMs;
      lastDurationMs = e.durationMs;
    } else if (e.type === 'remote') {
      if (e.command === 'play') {
        rntpEngine.play().catch(() => {});
      } else if (e.command === 'pause') {
        rntpEngine.pause().catch(() => {});
      } else if (e.command === 'seek' && e.positionMs !== undefined) {
        rntpEngine.seekTo(e.positionMs).catch(() => {});
      }
    }
  });
}

export async function playFile(
  absolutePath: string,
  title: string,
): Promise<void> {
  wire();
  lastPositionMs = 0;
  await rntpEngine.load(
    [
      {
        id: title,
        url: fileUrl(absolutePath),
        title,
        artist: 'Sangeet spike',
        album: '',
        artworkUrl: null,
        durationMs: 0,
      },
    ],
    { startIndex: 0, play: true },
  );
}

export async function setSpikeRate(rate: number): Promise<void> {
  if (rate < SPEED_MIN || rate > SPEED_MAX) {
    throw new RangeError(`Rate must be ${SPEED_MIN} to ${SPEED_MAX}`);
  }
  await rntpEngine.setRate(rate);
}

export const spikePlayer = {
  pause: () => rntpEngine.pause(),
  resume: () => rntpEngine.play(),
  seekTo: (seconds: number) => rntpEngine.seekTo(seconds * 1000),
  getProgress: async () => ({
    position: lastPositionMs / 1000,
    duration: lastDurationMs / 1000,
  }),
  onError: (listener: (message: string) => void) => {
    wire();
    const off = rntpEngine.subscribe(e => {
      if (e.type === 'error') {
        listener(e.message);
      }
    });
    return { remove: off };
  },
  onState: (listener: (state: string) => void) => {
    wire();
    const off = rntpEngine.subscribe(e => {
      if (e.type === 'state') {
        listener(e.state);
      }
    });
    return { remove: off };
  },
};
