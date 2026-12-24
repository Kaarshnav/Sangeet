import type { EngineEvent } from '../src/domain/ports/PlayerEngine';

type Handler = (payload: never) => void;
const mockHandlers = new Map<string, Handler>();
const mockCalls: string[] = [];
let mockQueue: { id: string }[] = [];

jest.mock('react-native-track-player', () => {
  const track = (name: string) =>
    jest.fn(async (...args: unknown[]) => {
      mockCalls.push(`${name}:${args.map(a => JSON.stringify(a)).join(',')}`);
    });
  return {
    __esModule: true,
    default: {
      setupPlayer: track('setup'),
      updateOptions: track('options'),
      reset: track('reset'),
      setQueue: track('setQueue'),
      skip: track('skip'),
      play: track('play'),
      pause: track('pause'),
      seekTo: track('seekTo'),
      setRate: track('setRate'),
      setRepeatMode: track('setRepeatMode'),
      remove: track('remove'),
      add: track('add'),
      getQueue: jest.fn(async () => mockQueue),
      getActiveTrackIndex: jest.fn(async () => 3),
      addEventListener: (event: string, handler: Handler) => {
        mockHandlers.set(event, handler);
        return { remove: jest.fn() };
      },
      registerPlaybackService: jest.fn(),
    },
    Capability: {
      Play: 1,
      Pause: 2,
      SkipToNext: 3,
      SkipToPrevious: 4,
      SeekTo: 5,
    },
    PitchAlgorithm: { Music: 2 },
    RepeatMode: { Off: 0, Track: 1, Queue: 2 },
    State: {
      Playing: 'playing',
      Paused: 'paused',
      Ready: 'ready',
      Stopped: 'stopped',
      Loading: 'loading',
      Buffering: 'buffering',
      Ended: 'ended',
      Error: 'error',
      None: 'none',
    },
    Event: {
      PlaybackState: 'playback-state',
      PlaybackError: 'playback-error',
      PlaybackQueueEnded: 'playback-queue-ended',
      PlaybackActiveTrackChanged: 'playback-active-track-changed',
      PlaybackPlayWhenReadyChanged: 'playback-play-when-ready-changed',
      PlaybackProgressUpdated: 'playback-progress-updated',
      RemotePlay: 'remote-play',
      RemotePause: 'remote-pause',
      RemoteNext: 'remote-next',
      RemotePrevious: 'remote-previous',
      RemoteSeek: 'remote-seek',
      RemoteDuck: 'remote-duck',
    },
  };
});

import {
  RntpPlayerEngine,
  classifyError,
  mapState,
} from '../src/adapters/player/RntpPlayerEngine';

const track = {
  id: 'Music/a.m4a',
  url: 'file:///docs/Music/a.m4a',
  title: 'A',
  artist: 'B',
  album: 'C',
  artworkUrl: 'file:///docs/a.jpg',
  durationMs: 61500,
};

async function ready() {
  const engine = new RntpPlayerEngine();
  const events: EngineEvent[] = [];
  engine.subscribe(e => events.push(e));
  await engine.load([track], { startIndex: 0, play: false });
  const fire = (name: string, payload: unknown) =>
    (mockHandlers.get(name) as unknown as (p: unknown) => void)(payload);
  return { engine, events, fire };
}

beforeEach(() => {
  mockHandlers.clear();
  mockCalls.length = 0;
});

describe('RntpPlayerEngine', () => {
  it('sets up once, registers lock-screen commands and loads a queue paused', async () => {
    const { engine } = await ready();
    await engine.play();
    expect(mockCalls.filter(c => c.startsWith('setup'))).toHaveLength(1);
    const options = mockCalls.find(c => c.startsWith('options'))!;
    expect(options).toContain('"capabilities":[1,2,3,4,5]');
    const queue = mockCalls.find(c => c.startsWith('setQueue'))!;
    expect(queue).toContain('"duration":61.5');
    expect(queue).toContain('"artwork":"file:///docs/a.jpg"');
    expect(queue).toContain('"pitchAlgorithm":2');
    expect(mockCalls).toContain('skip:0,');
    // Loaded paused (INV-3): play is only called by the explicit play().
    expect(mockCalls.filter(c => c.startsWith('play'))).toHaveLength(1);
  });

  it('plays on load when asked, converts ms to seconds and maps repeat', async () => {
    const engine = new RntpPlayerEngine();
    await engine.load([track], { startIndex: 0, positionMs: 5000, play: true });
    expect(mockCalls).toContain('skip:0,5');
    expect(mockCalls.filter(c => c.startsWith('play'))).toHaveLength(1);
    await engine.seekTo(1500);
    await engine.setRate(1.5);
    await engine.setRepeat('one');
    await engine.setRepeat('all');
    await engine.setRepeat('off');
    expect(mockCalls).toContain('seekTo:1.5');
    expect(mockCalls).toContain('setRate:1.5');
    expect(mockCalls.filter(c => c.startsWith('setRepeatMode'))).toEqual([
      'setRepeatMode:1',
      'setRepeatMode:2',
      'setRepeatMode:0',
    ]);
  });

  it('reorders around the playing song without touching it (shuffle, AD-3)', async () => {
    const engine = new RntpPlayerEngine();
    const t = (id: string) => ({ ...track, id });
    // The mocked player says the active index is 3.
    mockQueue = ['x', 'y', 'z', 'cur', 'w'].map(id => ({ id }));
    await engine.reorder([t('a'), t('cur'), t('b'), t('c')], 'cur');
    expect(mockCalls.find(c => c.startsWith('remove'))).toBe(
      'remove:[0,1,2,4]',
    );
    const adds = mockCalls.filter(c => c.startsWith('add'));
    expect(adds).toHaveLength(2);
    expect(adds[0]).toMatch(/^add:\[.*"id":"a".*\],0$/);
    expect(adds[1]).toMatch(/"id":"b".*"id":"c"/);
    expect(adds[1]).not.toMatch(/,\d+$/);
    expect(mockCalls.some(c => c.startsWith('reset'))).toBe(false);
    // The playing song changed meanwhile: it refuses, so the service can reload.
    mockQueue = ['x', 'y', 'z', 'other', 'w'].map(id => ({ id }));
    await expect(engine.reorder([t('cur')], 'cur')).rejects.toThrow();
  });

  it('reorders around the right copy when the playing song is queued twice (E04-REQ-62)', async () => {
    const engine = new RntpPlayerEngine();
    const t = (id: string) => ({ ...track, id });
    mockQueue = ['x', 'y', 'z', 'cur', 'w'].map(id => ({ id }));
    await engine.reorder([t('a'), t('cur'), t('cur'), t('b')], 'cur', 2);
    const adds = mockCalls.filter(c => c.startsWith('add'));
    // Two songs go in front of the playing one, one behind it.
    expect(adds[0]).toMatch(/"id":"a".*"id":"cur".*\],0$/);
    expect(adds[1]).toMatch(/^add:\[.*"id":"b".*\]$/);
  });

  it('an empty list clears the player without playing', async () => {
    const engine = new RntpPlayerEngine();
    await engine.load([], { startIndex: 0, play: false });
    expect(mockCalls.some(c => c.startsWith('setQueue'))).toBe(false);
    expect(mockCalls).toContain('reset:');
  });

  it('turns library events into normalised events', async () => {
    const { events, fire } = await ready();
    fire('playback-state', { state: 'playing' });
    fire('playback-progress-updated', { position: 1.5, duration: 61.5 });
    fire('playback-active-track-changed', { index: 2, track: { id: 'x' } });
    fire('playback-queue-ended', {});
    fire('remote-play', {});
    fire('remote-pause', {});
    fire('remote-next', {});
    fire('remote-previous', {});
    fire('remote-seek', { position: 12.25 });
    expect(events).toEqual([
      { type: 'state', state: 'playing' },
      { type: 'progress', positionMs: 1500, durationMs: 61500 },
      { type: 'track-changed', index: 2, trackId: 'x' },
      { type: 'state', state: 'ended' },
      { type: 'remote', command: 'play' },
      { type: 'remote', command: 'pause' },
      { type: 'remote', command: 'next' },
      { type: 'remote', command: 'previous' },
      { type: 'remote', command: 'seek', positionMs: 12250 },
    ]);
  });

  it('maps iOS duck events to interruptions', async () => {
    const { events, fire } = await ready();
    fire('remote-duck', { paused: true });
    fire('remote-duck', { paused: false });
    fire('remote-duck', { paused: true, permanent: true });
    expect(events).toEqual([
      { type: 'interruption', phase: 'began' },
      { type: 'interruption', phase: 'ended', shouldResume: true },
      { type: 'interruption', phase: 'ended', shouldResume: false },
    ]);
  });

  it('reads the real iOS error shapes: state payload and string-only playback-error', async () => {
    const engine = new RntpPlayerEngine();
    const events: EngineEvent[] = [];
    engine.subscribe(e => events.push(e));
    const two = [track, { ...track, id: 'Music/b.m4a' }];
    await engine.load(two, { startIndex: 0, play: false });
    const fire = (name: string, payload: unknown) =>
      (mockHandlers.get(name) as unknown as (p: unknown) => void)(payload);
    // Events arrive in native order; the failing track is the last one named.
    fire('playback-active-track-changed', {
      index: 1,
      track: { id: 'Music/b.m4a' },
    });
    fire('playback-state', {
      state: 'error',
      error: {
        code: 'ios_track_unplayable',
        message: 'The track could not be played',
      },
    });
    fire('playback-error', {
      error: 'Cannot Open: this item is protected by FairPlay',
    });
    // A skip in flight cannot move the blame: no lookup is made after the event.
    fire('playback-active-track-changed', {
      index: 0,
      track: { id: 'Music/a.m4a' },
    });
    expect(events).toEqual([
      { type: 'track-changed', index: 1, trackId: 'Music/b.m4a' },
      { type: 'state', state: 'error' },
      {
        type: 'error',
        kind: 'unplayable',
        message: 'ios_track_unplayable: The track could not be played',
        index: 1,
        trackId: 'Music/b.m4a',
      },
      {
        type: 'error',
        kind: 'protected',
        message: ': Cannot Open: this item is protected by FairPlay',
        index: 1,
        trackId: 'Music/b.m4a',
      },
      { type: 'track-changed', index: 0, trackId: 'Music/a.m4a' },
    ]);
  });

  it('leaves out a zero or missing tag duration so the real one is used', async () => {
    const engine = new RntpPlayerEngine();
    await engine.load([{ ...track, durationMs: 0 }], {
      startIndex: 0,
      play: false,
    });
    const queue = mockCalls.find(c => c.startsWith('setQueue'))!;
    expect(queue).not.toContain('duration');
  });

  it('does not start from a Ready state unless the listener asked to play', () => {
    expect(mapState('ready', false)).toBe('paused');
    expect(mapState('ready', true)).toBe('loading');
    expect(mapState('playing', false)).toBe('playing');
    expect(mapState('ended', false)).toBe('ended');
    expect(mapState(undefined, false)).toBe('idle');
    expect(classifyError('a', 'drm')).toBe('protected');
  });
});
