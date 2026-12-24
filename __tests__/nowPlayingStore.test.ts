import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';

const song = (id: string, available = true): LibrarySong => ({
  trackId: id,
  title: id,
  artist: 'a',
  album: 'b',
  durationMs: 1000,
  artPath: null,
  available,
});

const list = [song('a'), song('b'), song('gone', false), song('c')];

describe('queue actions (E03-REQ-17, 18; INV-4)', () => {
  it('tap replaces the queue with the visible list and makes the song current', () => {
    const store = new NowPlayingStore();
    store.playFrom(list, 'b');
    expect(store.getState()).toEqual({
      queue: ['a', 'b', 'c'],
      currentId: 'b',
      playing: true,
    });
  });

  it('tapping the current song changes nothing and notifies nobody', () => {
    const store = new NowPlayingStore();
    store.playFrom(list, 'b');
    const listener = jest.fn();
    store.subscribe(listener);
    const before = store.getState();
    store.playFrom(list, 'b');
    expect(store.getState()).toBe(before);
    expect(listener).not.toHaveBeenCalled();
  });

  it('tapping the current song while paused resumes it, queue unchanged', () => {
    const store = new NowPlayingStore();
    store.playFrom(list, 'b');
    store.togglePlaying();
    store.playFrom(list, 'b');
    expect(store.getState()).toEqual({
      queue: ['a', 'b', 'c'],
      currentId: 'b',
      playing: true,
    });
  });

  it('tapping the current song from another list replaces the queue and keeps the song (E03-REQ-38)', () => {
    const store = new NowPlayingStore();
    store.playFrom(list, 'b');
    const page = [song('b'), song('z'), song('gone', false)];
    store.playFrom(page, 'b');
    expect(store.getState()).toEqual({
      queue: ['b', 'z'],
      currentId: 'b',
      playing: true,
    });
    const listener = jest.fn();
    store.subscribe(listener);
    store.playFrom(page, 'b');
    expect(listener).not.toHaveBeenCalled();
  });

  it('prune drops vanished ids and clears a vanished current song', () => {
    const store = new NowPlayingStore();
    store.playFrom(list, 'b');
    store.prune([song('a'), song('b'), song('c', false)]);
    expect(store.getState().queue).toEqual(['a', 'b']);
    expect(store.getState().currentId).toBe('b');
    const listener = jest.fn();
    store.subscribe(listener);
    store.prune([song('a'), song('b')]);
    expect(listener).not.toHaveBeenCalled();
    store.prune([song('a')]);
    expect(store.getState()).toEqual({
      queue: ['a'],
      currentId: null,
      playing: false,
    });
  });

  it('ignores a tap on an unavailable or unknown song', () => {
    const store = new NowPlayingStore();
    store.playFrom(list, 'gone');
    store.playFrom(list, 'nope');
    expect(store.getState().currentId).toBeNull();
  });

  it('play all starts at the first available song, shuffle permutes the queue', () => {
    const store = new NowPlayingStore(() => 0);
    store.playAll(list);
    expect(store.getState().queue).toEqual(['a', 'b', 'c']);
    expect(store.getState().currentId).toBe('a');
    store.shuffle(list);
    const s = store.getState();
    expect([...s.queue].sort()).toEqual(['a', 'b', 'c']);
    expect(s.currentId).toBe(s.queue[0]);
  });

  it('does nothing for an empty or all-unavailable list', () => {
    const store = new NowPlayingStore();
    store.playAll([song('x', false)]);
    store.shuffle([]);
    expect(store.getState().currentId).toBeNull();
  });

  it('toggles play state and wraps Next', () => {
    const store = new NowPlayingStore();
    store.togglePlaying(); // no song: no-op
    expect(store.getState().playing).toBe(false);
    store.playFrom(list, 'c');
    store.togglePlaying();
    expect(store.getState().playing).toBe(false);
    store.next();
    expect(store.getState().currentId).toBe('a');
  });
});

describe('with a playback service attached (epic 4)', () => {
  const commands = () => ({
    setQueue: jest.fn(),
    play: jest.fn(),
    toggle: jest.fn(),
    next: jest.fn(),
    previous: jest.fn(),
    seekTo: jest.fn(),
    jumpForward: jest.fn(),
    jumpBack: jest.fn(),
    setShuffle: jest.fn(),
    setRepeat: jest.fn(),
    setRate: jest.fn(),
    playNext: jest.fn(),
    addToQueue: jest.fn(),
    moveInQueue: jest.fn(),
    removeFromQueue: jest.fn(),
    clearUpcoming: jest.fn(),
    jumpToQueue: jest.fn(),
  });

  it('forwards the queue and leaves toggle and next to the service', () => {
    const store = new NowPlayingStore();
    const c = commands();
    store.attach(c);
    store.playFrom(list, 'b');
    expect(c.setQueue).toHaveBeenCalledWith(
      [list[0], list[1], list[3]],
      'b',
      true,
    );
    store.togglePlaying();
    store.next();
    store.previous();
    expect(c.toggle).toHaveBeenCalledTimes(1);
    expect(c.next).toHaveBeenCalledTimes(1);
    expect(c.previous).toHaveBeenCalledTimes(1);
    // The service owns these changes; the store did not move by itself.
    expect(store.getState().currentId).toBe('b');
    expect(store.getState().playing).toBe(true);
  });

  it('resumes a paused current song with play, not a reload', () => {
    const store = new NowPlayingStore();
    const c = commands();
    store.attach(c);
    store.playFrom(list, 'b');
    store.mirror({ playing: false });
    c.setQueue.mockClear();
    store.playFrom(list, 'b');
    expect(c.play).toHaveBeenCalledTimes(1);
    expect(c.setQueue).not.toHaveBeenCalled();
  });

  it('mirrors engine state and progress and tells listeners once', () => {
    const store = new NowPlayingStore();
    store.playFrom(list, 'a');
    const state = jest.fn();
    const progress = jest.fn();
    store.subscribe(state);
    store.subscribeProgress(progress);
    store.mirror({ currentId: 'c', playing: false });
    store.mirror({ currentId: 'c', playing: false });
    store.mirrorProgress({ positionMs: 1000, durationMs: 5000 });
    store.mirrorProgress({ positionMs: 1000, durationMs: 5000 });
    expect(state).toHaveBeenCalledTimes(1);
    expect(progress).toHaveBeenCalledTimes(1);
    expect(store.getProgress()).toEqual({ positionMs: 1000, durationMs: 5000 });
  });
});
