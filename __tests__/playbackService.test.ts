import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import { PlaybackService } from '../src/domain/services/PlaybackService';
import {
  MESSAGE_LOOP_STOPPED,
  MESSAGE_PROTECTED,
  MESSAGE_PROTECTED_SKIPPED,
  MESSAGE_SKIPPED,
  MESSAGE_UNPLAYABLE,
} from '../src/domain/services/playbackSignals';
import { FakeFileSystem } from '../test-utils/fakes';
import { FakePlayerEngine } from '../test-utils/FakePlayerEngine';

const song = (i: number, over: Partial<LibrarySong> = {}): LibrarySong => ({
  trackId: `Music/s${i}.mp3`,
  title: `Song ${i}`,
  artist: 'Artist',
  album: 'Album',
  durationMs: 200000,
  artPath: null,
  available: true,
  ...over,
});

function setup(count = 5) {
  const clock = { t: 1_000_000 };
  const files = new FakeFileSystem();
  const songs = Array.from({ length: count }, (_, i) => song(i));
  songs.forEach(s => files.addFile(s.trackId));
  const engine = new FakePlayerEngine();
  const store = new NowPlayingStore();
  const service = new PlaybackService({
    engine,
    store,
    files,
    documentsDir: async () => '/docs',
    now: () => clock.t,
  });
  const settle = async () => {
    for (let i = 0; i < 6; i++) {
      await service.idle();
    }
  };
  const progress = (positionMs: number) =>
    engine.emit({ type: 'progress', positionMs, durationMs: 200000 });
  const start = async (at = 0) => {
    store.playFrom(songs, songs[at].trackId);
    await settle();
  };
  const noticeText = () => service.notice.getSnapshot()?.text ?? null;
  return {
    clock,
    files,
    songs,
    engine,
    store,
    service,
    settle,
    progress,
    start,
    noticeText,
  };
}

const currentIndex = (t: ReturnType<typeof setup>) =>
  t.songs.findIndex(s => s.trackId === t.store.getState().currentId);

describe('starting playback (E04-REQ-01, 02, 03; INV-3)', () => {
  it('does nothing until the listener acts (INV-3)', async () => {
    const t = setup();
    await t.settle();
    expect(t.engine.calls).toEqual([]);
    expect(t.store.getState().playing).toBe(false);
  });

  it('loads the queue with metadata and plays from the tapped song', async () => {
    const t = setup(3);
    t.songs[1] = song(1, { title: '', artist: '', artPath: '/docs/art 1.jpg' });
    t.files.addFile(t.songs[1].trackId);
    t.store.playFrom(t.songs, t.songs[1].trackId);
    await t.settle();
    expect(t.engine.calls[0]).toBe('load');
    expect(t.engine.index).toBe(1);
    expect(t.engine.playing).toBe(true);
    expect(t.engine.tracks.map(x => x.id)).toEqual(t.songs.map(s => s.trackId));
    expect(t.engine.tracks[0]).toEqual({
      id: 'Music/s0.mp3',
      url: 'file:///docs/Music/s0.mp3',
      title: 'Song 0',
      artist: 'Artist',
      album: 'Album',
      artworkUrl: null,
      durationMs: 200000,
    });
    // Blank tags use the display fallbacks; art becomes a file URL.
    expect(t.engine.tracks[1].title).toBe('s1');
    expect(t.engine.tracks[1].artist).toBe('Unknown artist');
    expect(t.engine.tracks[1].artworkUrl).toBe('file:///docs/art%201.jpg');
  });

  it('shows the engine state in the store and dock', async () => {
    const t = setup();
    await t.start(2);
    expect(t.store.getState()).toMatchObject({
      currentId: 'Music/s2.mp3',
      playing: true,
    });
    t.progress(5000);
    expect(t.store.getProgress()).toEqual({
      positionMs: 5000,
      durationMs: 200000,
    });
  });

  it('pause and play go to the engine', async () => {
    const t = setup();
    await t.start();
    t.store.togglePlaying();
    await t.settle();
    expect(t.engine.playing).toBe(false);
    expect(t.store.getState().playing).toBe(false);
    t.store.togglePlaying();
    await t.settle();
    expect(t.engine.playing).toBe(true);
    expect(t.store.getState().playing).toBe(true);
  });

  it('tapping the playing song again does not restart it (E03-REQ-18)', async () => {
    const t = setup();
    await t.start(1);
    t.store.playFrom(t.songs, t.songs[1].trackId);
    await t.settle();
    expect(t.engine.calls.filter(c => c === 'load')).toHaveLength(1);
  });

  it('a new list around the current song keeps its position', async () => {
    const t = setup();
    await t.start(1);
    t.progress(42000);
    t.store.playFrom(t.songs.slice(1), t.songs[1].trackId);
    await t.settle();
    expect(t.engine.calls.filter(c => c === 'load')).toHaveLength(2);
    expect(t.engine.positionMs).toBe(42000);
    expect(t.engine.index).toBe(0);
  });

  it('pruning the current song clears the engine', async () => {
    const t = setup();
    await t.start(1);
    t.store.prune(t.songs.filter(s => s !== t.songs[1]));
    await t.settle();
    expect(t.engine.tracks).toEqual([]);
    expect(t.store.getState().currentId).toBeNull();
  });

  it('rate is clamped and repeat is passed on', async () => {
    const t = setup();
    await t.start();
    t.service.setRate(3);
    t.service.setRepeat('all');
    await t.settle();
    expect(t.engine.rate).toBe(2);
    expect(t.engine.repeat).toBe('all');
  });
});

describe('remote commands (E04-REQ-04)', () => {
  it('play, pause, next, previous and seek act like the app controls', async () => {
    const t = setup();
    await t.start(1);
    t.engine.emit({ type: 'remote', command: 'pause' });
    await t.settle();
    expect(t.engine.playing).toBe(false);
    t.engine.emit({ type: 'remote', command: 'play' });
    await t.settle();
    expect(t.engine.playing).toBe(true);
    t.engine.emit({ type: 'remote', command: 'next' });
    await t.settle();
    expect(t.engine.index).toBe(2);
    t.engine.emit({ type: 'remote', command: 'previous' });
    await t.settle();
    expect(t.engine.index).toBe(1);
    t.engine.emit({ type: 'remote', command: 'seek', positionMs: 33000 });
    await t.settle();
    expect(t.engine.positionMs).toBe(33000);
  });

  it('do nothing and do not crash with an empty queue', async () => {
    const t = setup();
    (['play', 'pause', 'next', 'previous'] as const).forEach(command =>
      t.engine.emit({ type: 'remote', command }),
    );
    t.engine.emit({ type: 'remote', command: 'seek', positionMs: 5 });
    await t.settle();
    expect(t.engine.calls.filter(c => c !== 'pause')).toEqual([]);
    expect(t.store.getState().playing).toBe(false);
  });
});

describe('interruptions and routes (E04-REQ-06..10)', () => {
  it('pauses when a call begins and resumes when it ends and iOS allows', async () => {
    const t = setup();
    await t.start();
    t.engine.emit({ type: 'interruption', phase: 'began' });
    await t.settle();
    expect(t.engine.playing).toBe(false);
    expect(t.store.getState().playing).toBe(false);
    t.engine.emit({ type: 'interruption', phase: 'ended', shouldResume: true });
    await t.settle();
    expect(t.engine.playing).toBe(true);
    expect(t.store.getState().playing).toBe(true);
  });

  it('stays paused when iOS does not allow resuming', async () => {
    const t = setup();
    await t.start();
    t.engine.emit({ type: 'interruption', phase: 'began' });
    t.engine.emit({
      type: 'interruption',
      phase: 'ended',
      shouldResume: false,
    });
    await t.settle();
    expect(t.engine.playing).toBe(false);
  });

  it('stays paused when the listener had paused before (E04-REQ-08)', async () => {
    const t = setup();
    await t.start();
    t.store.togglePlaying();
    await t.settle();
    t.engine.emit({ type: 'interruption', phase: 'began' });
    t.engine.emit({ type: 'interruption', phase: 'ended', shouldResume: true });
    await t.settle();
    expect(t.engine.playing).toBe(false);
    expect(t.store.getState().playing).toBe(false);
  });

  it('two began events do not forget that it was playing', async () => {
    const t = setup();
    await t.start();
    t.engine.emit({ type: 'interruption', phase: 'began' });
    t.engine.emit({ type: 'interruption', phase: 'began' });
    t.engine.emit({ type: 'interruption', phase: 'ended', shouldResume: true });
    await t.settle();
    expect(t.engine.playing).toBe(true);
  });

  it('a pause the listener presses during the call is respected', async () => {
    const t = setup();
    await t.start();
    t.engine.emit({ type: 'interruption', phase: 'began' });
    t.service.pause();
    t.engine.emit({ type: 'interruption', phase: 'ended', shouldResume: true });
    await t.settle();
    expect(t.engine.playing).toBe(false);
  });

  it('unplugging pauses and plugging in never starts playback', async () => {
    const t = setup();
    await t.start();
    t.engine.emit({ type: 'interruption', phase: 'route-lost' });
    await t.settle();
    expect(t.engine.playing).toBe(false);
    t.engine.emit({ type: 'interruption', phase: 'route-available' });
    await t.settle();
    expect(t.engine.playing).toBe(false);
    expect(t.store.getState().playing).toBe(false);
  });

  it('a system pause with no command is followed', async () => {
    const t = setup();
    await t.start();
    t.engine.emit({ type: 'state', state: 'paused' });
    expect(t.store.getState().playing).toBe(false);
  });
});

describe('Previous and Next (E04-REQ-11..17)', () => {
  it('Previous within 3 s goes to the previous song', async () => {
    const t = setup();
    await t.start(2);
    t.progress(2000);
    t.service.previous();
    await t.settle();
    expect(currentIndex(t)).toBe(1);
    expect(t.engine.index).toBe(1);
  });

  it('Previous after 3 s restarts the song', async () => {
    const t = setup();
    await t.start(2);
    t.progress(10000);
    t.service.previous();
    await t.settle();
    expect(currentIndex(t)).toBe(2);
    expect(t.engine.positionMs).toBe(0);
    expect(t.engine.calls).toContain('seek:0');
  });

  it('Previous on the first song goes to 0:00', async () => {
    const t = setup();
    await t.start(0);
    t.progress(2000);
    t.service.previous();
    await t.settle();
    expect(currentIndex(t)).toBe(0);
    expect(t.engine.positionMs).toBe(0);
  });

  it('Next plays the next song', async () => {
    const t = setup();
    await t.start(1);
    t.store.next();
    await t.settle();
    expect(currentIndex(t)).toBe(2);
    expect(t.engine.index).toBe(2);
    expect(t.engine.playing).toBe(true);
  });

  it('Next on the last song stays on it, paused (repeat off)', async () => {
    const t = setup();
    await t.start(4);
    t.store.next();
    await t.settle();
    expect(currentIndex(t)).toBe(4);
    expect(t.engine.playing).toBe(false);
    expect(t.store.getState().playing).toBe(false);
  });

  it('Next on the last song wraps with repeat all', async () => {
    const t = setup();
    await t.start(4);
    t.service.setRepeat('all');
    t.store.next();
    await t.settle();
    expect(currentIndex(t)).toBe(0);
    expect(t.engine.playing).toBe(true);
  });

  it('a song ending on its own moves on in the store', async () => {
    const t = setup();
    await t.start(1);
    t.engine.finishTrack();
    expect(currentIndex(t)).toBe(2);
    expect(t.store.getProgress().positionMs).toBe(0);
  });

  it('the last song ending stays on it, paused at 0:00', async () => {
    const t = setup();
    await t.start(4);
    t.progress(199000);
    t.engine.finishTrack();
    await t.settle();
    expect(currentIndex(t)).toBe(4);
    expect(t.store.getState().playing).toBe(false);
    expect(t.store.getProgress().positionMs).toBe(0);
    expect(t.engine.playing).toBe(false);
    expect(t.engine.index).toBe(4);
    expect(t.engine.positionMs).toBe(0);
  });

  it('ten quick Next taps end on the tenth song after the start', async () => {
    const t = setup(15);
    await t.start(1);
    for (let i = 0; i < 10; i++) {
      t.store.next();
    }
    expect(currentIndex(t)).toBe(11);
    await t.settle();
    expect(currentIndex(t)).toBe(11);
    expect(t.engine.index).toBe(11);
    expect(t.engine.skips).toEqual([11]);
    expect(t.engine.playing).toBe(true);
  });

  it('quick Previous taps end on the song the last tap selects', async () => {
    const t = setup(15);
    await t.start(12);
    t.progress(1000);
    for (let i = 0; i < 4; i++) {
      t.service.previous();
    }
    await t.settle();
    expect(currentIndex(t)).toBe(8);
    expect(t.engine.index).toBe(8);
  });

  it('a stale engine step during quick taps does not win', async () => {
    const t = setup(15);
    await t.start(1);
    t.store.next();
    t.store.next();
    t.engine.emit({ type: 'track-changed', index: 2, trackId: null });
    expect(currentIndex(t)).toBe(3);
    await t.settle();
    expect(currentIndex(t)).toBe(3);
  });
});

describe('unavailable songs are skipped (E04-REQ-18; INV-4)', () => {
  it('Next steps over a missing file with no message', async () => {
    const t = setup();
    await t.start(0);
    t.files.remove(t.songs[1].trackId);
    t.store.next();
    await t.settle();
    expect(currentIndex(t)).toBe(2);
    expect(t.engine.index).toBe(2);
    expect(t.noticeText()).toBeNull();
  });

  it('Previous steps back over a missing file', async () => {
    const t = setup();
    await t.start(3);
    t.files.remove(t.songs[2].trackId);
    t.progress(1000);
    t.service.previous();
    await t.settle();
    expect(currentIndex(t)).toBe(1);
  });

  it('a missing tapped song starts at the next one', async () => {
    const t = setup();
    t.files.remove(t.songs[1].trackId);
    t.store.playFrom(t.songs, t.songs[1].trackId);
    await t.settle();
    expect(currentIndex(t)).toBe(2);
    expect(t.engine.index).toBe(2);
    expect(t.noticeText()).toBeNull();
  });

  it('a song that went missing during native playback is skipped silently', async () => {
    const t = setup();
    await t.start(0);
    t.files.remove(t.songs[1].trackId);
    t.engine.failing.set(t.songs[1].trackId, 'unplayable');
    t.engine.finishTrack();
    await t.settle();
    expect(currentIndex(t)).toBe(2);
    expect(t.noticeText()).toBeNull();
    expect(t.service.unplayable.has(t.songs[1].trackId)).toBe(false);
  });

  it('Next with only missing songs ahead stays and pauses', async () => {
    const t = setup(3);
    await t.start(0);
    t.files.remove(t.songs[1].trackId);
    t.files.remove(t.songs[2].trackId);
    t.store.next();
    await t.settle();
    expect(currentIndex(t)).toBe(0);
    expect(t.store.getState().playing).toBe(false);
  });

  it('a queue of only missing files does not crash and plays nothing', async () => {
    const t = setup(2);
    t.songs.forEach(s => t.files.remove(s.trackId));
    t.store.playFrom(t.songs, t.songs[0].trackId);
    await t.settle();
    expect(t.engine.tracks).toEqual([]);
    expect(t.store.getState().playing).toBe(false);
  });
});

describe('unplayable songs (E04-REQ-19..23; INV-5)', () => {
  it('skips to the next song with the message and marks the song', async () => {
    const t = setup();
    await t.start(0);
    t.engine.failing.set(t.songs[1].trackId, 'unplayable');
    t.engine.finishTrack();
    await t.settle();
    expect(t.noticeText()).toBe(MESSAGE_SKIPPED);
    expect(t.service.unplayable.has(t.songs[1].trackId)).toBe(true);
    expect(currentIndex(t)).toBe(2);
    expect(t.engine.index).toBe(2);
    expect(t.engine.playing).toBe(true);
  });

  it('a tapped song that fails is skipped too', async () => {
    const t = setup();
    t.engine.failing.set(t.songs[0].trackId, 'unplayable');
    await t.start(0);
    expect(t.noticeText()).toBe(MESSAGE_SKIPPED);
    expect(currentIndex(t)).toBe(1);
    expect(t.engine.playing).toBe(true);
  });

  it('stops after five failures in a row with a message', async () => {
    const t = setup(10);
    for (let i = 1; i <= 7; i++) {
      t.engine.failing.set(t.songs[i].trackId, 'unplayable');
    }
    await t.start(0);
    t.engine.finishTrack();
    await t.settle();
    expect(t.noticeText()).toBe(MESSAGE_LOOP_STOPPED);
    expect(currentIndex(t)).toBe(5);
    expect(t.store.getState().playing).toBe(false);
    expect(t.engine.playing).toBe(false);
  });

  it('a song that plays resets the count', async () => {
    const t = setup(10);
    [1, 2, 3, 4, 6, 7, 8, 9].forEach(i =>
      t.engine.failing.set(t.songs[i].trackId, 'unplayable'),
    );
    await t.start(0);
    t.engine.finishTrack();
    await t.settle();
    expect(currentIndex(t)).toBe(5);
    t.progress(1000);
    t.engine.finishTrack();
    await t.settle();
    // Four more failures, then the end of the queue: not the five-in-a-row message.
    expect(t.noticeText()).toBe(MESSAGE_UNPLAYABLE);
    expect(t.store.getState().playing).toBe(false);
  });

  it('the only song failing stops with the message and no crash', async () => {
    const t = setup(1);
    t.engine.failing.set(t.songs[0].trackId, 'unplayable');
    await t.start(0);
    expect(t.noticeText()).toBe(MESSAGE_UNPLAYABLE);
    expect(t.store.getState()).toMatchObject({
      currentId: t.songs[0].trackId,
      playing: false,
    });
    expect(t.service.unplayable.has(t.songs[0].trackId)).toBe(true);
  });

  it('a protected M4A says the file is protected', async () => {
    const t = setup();
    await t.start(0);
    t.engine.failing.set(t.songs[1].trackId, 'protected');
    t.engine.finishTrack();
    await t.settle();
    expect(t.noticeText()).toBe(MESSAGE_PROTECTED_SKIPPED);
    expect(t.noticeText()).toMatch(/protected/);
  });

  it('a protected last or only song stops with the protected message', async () => {
    const t = setup(1);
    t.engine.failing.set(t.songs[0].trackId, 'protected');
    await t.start(0);
    expect(t.noticeText()).toBe(MESSAGE_PROTECTED);
  });

  it('an engine command that throws is reported, not thrown', async () => {
    const t = setup();
    t.engine.rejectLoad = true;
    t.store.playFrom(t.songs, t.songs[0].trackId);
    await t.settle();
    expect(t.noticeText()).toBe(MESSAGE_UNPLAYABLE);
    expect(t.store.getState().playing).toBe(false);
  });
});

describe('event ordering and late events', () => {
  it('a duplicate error for the same song counts and shows once', async () => {
    const t = setup(8);
    await t.start(0);
    t.engine.failing.set(t.songs[1].trackId, 'unplayable');
    t.engine.finishTrack();
    t.engine.emit({
      type: 'error',
      kind: 'unplayable',
      message: 'again',
      index: 1,
      trackId: t.songs[1].trackId,
    });
    await t.settle();
    expect(currentIndex(t)).toBe(2);
    t.engine.emit({
      type: 'error',
      kind: 'unplayable',
      message: 'late',
      index: 1,
      trackId: t.songs[1].trackId,
    });
    await t.settle();
    expect(currentIndex(t)).toBe(2);
    // Four more failures would be needed for the stop; one duplicate must not add any.
    [2, 3, 4].forEach(i =>
      t.engine.failing.set(t.songs[i].trackId, 'unplayable'),
    );
    t.engine.finishTrack();
    await t.settle();
    expect(t.noticeText()).not.toBe(MESSAGE_LOOP_STOPPED);
  });

  it('a late error about a song the listener left marks nothing', async () => {
    const t = setup();
    await t.start(0);
    t.store.next();
    await t.settle();
    t.engine.emit({
      type: 'error',
      kind: 'unplayable',
      message: 'late',
      index: 0,
      trackId: t.songs[0].trackId,
    });
    await t.settle();
    expect(t.service.unplayable.has(t.songs[0].trackId)).toBe(false);
    expect(t.noticeText()).toBeNull();
    expect(currentIndex(t)).toBe(1);
  });

  it('the failure count restarts after the stop and on a listener tap', async () => {
    const t = setup(12);
    for (let i = 1; i <= 6; i++) {
      t.engine.failing.set(t.songs[i].trackId, 'unplayable');
    }
    await t.start(0);
    t.engine.finishTrack();
    await t.settle();
    expect(t.noticeText()).toBe(MESSAGE_LOOP_STOPPED);
    expect(currentIndex(t)).toBe(5);
    // The listener moves on to a failing song: one failure skips again, not a second stop.
    t.store.next();
    await t.settle();
    expect(t.noticeText()).toBe(MESSAGE_SKIPPED);
    expect(currentIndex(t)).toBe(7);
  });

  it('intermediate engine steps while loading or tapping do not revert the store', async () => {
    const t = setup(15);
    t.store.playFrom(t.songs, t.songs[3].trackId);
    t.engine.emit({
      type: 'track-changed',
      index: 0,
      trackId: t.songs[0].trackId,
    });
    await t.settle();
    expect(currentIndex(t)).toBe(3);
    t.store.next();
    t.store.next();
    t.engine.emit({
      type: 'track-changed',
      index: 4,
      trackId: t.songs[4].trackId,
    });
    await t.settle();
    expect(currentIndex(t)).toBe(5);
  });

  it('a native advance while a seek is in flight is still applied', async () => {
    const t = setup();
    await t.start(0);
    let open!: () => void;
    t.engine.seekGate = new Promise<void>(r => (open = r));
    t.service.seekTo(5000);
    t.engine.finishTrack();
    expect(currentIndex(t)).toBe(1);
    open();
    await t.settle();
    expect(currentIndex(t)).toBe(1);
  });

  it('a late paused echo of our own pause does not undo a quick play', async () => {
    const t = setup();
    await t.start();
    t.service.pause();
    t.service.play();
    t.engine.emit({ type: 'state', state: 'paused' });
    await t.settle();
    expect(t.store.getState().playing).toBe(true);
    // Intent is intact: the next toggle pauses.
    t.store.togglePlaying();
    await t.settle();
    expect(t.engine.playing).toBe(false);
  });

  it('a playing event restores the intent after an unrequested pause', async () => {
    const t = setup();
    await t.start();
    t.clock.t += 5000;
    t.engine.emit({ type: 'state', state: 'paused' });
    expect(t.store.getState().playing).toBe(false);
    t.engine.emit({ type: 'state', state: 'playing' });
    expect(t.store.getState().playing).toBe(true);
    t.store.togglePlaying();
    await t.settle();
    expect(t.engine.playing).toBe(false);
  });

  it('resumes after a call even when the pause arrives before the interruption', async () => {
    const t = setup();
    await t.start();
    t.engine.emit({ type: 'state', state: 'paused' });
    t.clock.t += 200;
    t.engine.emit({ type: 'interruption', phase: 'began' });
    t.engine.emit({ type: 'interruption', phase: 'ended', shouldResume: true });
    await t.settle();
    expect(t.engine.playing).toBe(true);
    expect(t.store.getState().playing).toBe(true);
  });

  it('a pause long before a call is not resumed by it', async () => {
    const t = setup();
    await t.start();
    t.clock.t += 60000;
    t.engine.emit({ type: 'state', state: 'paused' });
    t.clock.t += 5000;
    t.engine.emit({ type: 'interruption', phase: 'began' });
    t.engine.emit({ type: 'interruption', phase: 'ended', shouldResume: true });
    await t.settle();
    expect(t.engine.playing).toBe(false);
  });

  it('the queue end arriving twice is handled once and keeps later taps', async () => {
    const t = setup();
    await t.start(4);
    t.engine.emit({ type: 'state', state: 'ended' });
    t.engine.emit({ type: 'state', state: 'ended' });
    await t.settle();
    expect(t.engine.skips).toEqual([4]);
    // A tap between the two events survives the second one.
    t.service.setRepeat('all');
    t.store.next();
    t.engine.emit({ type: 'state', state: 'ended' });
    await t.settle();
    expect(currentIndex(t)).toBe(0);
    expect(t.engine.index).toBe(0);
    expect(t.engine.playing).toBe(true);
  });

  it('a new queue starts at 0:00 with its own length', async () => {
    const t = setup();
    await t.start(0);
    t.progress(50000);
    t.songs[2] = song(2, { durationMs: 90000 });
    t.store.playFrom(t.songs, t.songs[2].trackId);
    expect(t.store.getProgress()).toEqual({ positionMs: 0, durationMs: 90000 });
    await t.settle();
    t.service.previous();
    await t.settle();
    // Within the first 3 s: the previous song, not a restart (E04-REQ-11).
    expect(currentIndex(t)).toBe(1);
  });

  it('a failed seek or rate change keeps playing with no damaged-file message', async () => {
    const t = setup();
    await t.start(1);
    t.engine.rejects.add('seek').add('rate');
    t.engine.emit({ type: 'remote', command: 'seek', positionMs: 9000 });
    t.service.setRate(1.5);
    await t.settle();
    expect(t.noticeText()).toBeNull();
    expect(t.store.getState().playing).toBe(true);
    expect(t.engine.playing).toBe(true);
  });
});
