import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import { PlaybackService } from '../src/domain/services/PlaybackService';
import {
  buildQueue,
  dragTarget,
  moveTarget,
  type DragItem,
} from '../src/domain/services/queueView';
import { FakeFileSystem } from '../test-utils/fakes';
import { FakePlayerEngine } from '../test-utils/FakePlayerEngine';

const song = (
  i: number | string,
  over: Partial<LibrarySong> = {},
): LibrarySong => ({
  trackId: `Music/s${i}.mp3`,
  title: `Song ${i}`,
  artist: 'Artist',
  album: 'Album',
  durationMs: 200000,
  artPath: null,
  available: true,
  ...over,
});

function setup(count = 6, random?: () => number) {
  const files = new FakeFileSystem();
  const songs = Array.from({ length: count }, (_, i) => song(i));
  songs.forEach(s => files.addFile(s.trackId));
  ['x', 'y', 'z'].forEach(k => files.addFile(song(k).trackId));
  const clock = { t: 1_000_000 };
  const engine = new FakePlayerEngine();
  const store = new NowPlayingStore();
  const service = new PlaybackService({
    engine,
    store,
    files,
    documentsDir: async () => '/docs',
    random,
    now: () => clock.t,
  });
  const settle = async () => {
    for (let i = 0; i < 8; i++) {
      await service.idle();
    }
  };
  const start = async (at = 0, list = songs) => {
    store.playFrom(list, list[at].trackId);
    await settle();
  };
  const view = () => store.getQueueView();
  const order = () => view().ids.map(id => id.replace(/^Music\/s|\.mp3$/g, ''));
  const engineOrder = () =>
    engine.tracks.map(t => t.id.replace(/^Music\/s|\.mp3$/g, ''));
  return {
    clock,
    files,
    songs,
    engine,
    store,
    service,
    settle,
    start,
    view,
    order,
    engineOrder,
  };
}

describe('Play next and Add to queue (E04-REQ-60, 61, 62)', () => {
  it('Play next goes to the top of Playing next, Add to queue to its end', async () => {
    const t = setup();
    await t.start(1);
    t.store.addToQueue([song('x')]);
    t.store.playNext([song('y')]);
    t.store.addToQueue([song('z')]);
    await t.settle();
    expect(t.order()).toEqual(['0', '1', 'y', 'x', 'z', '2', '3', '4', '5']);
    expect(t.view()).toMatchObject({ index: 1, upNext: 3 });
    expect(t.engineOrder()).toEqual(t.order());
    // The playing song kept playing: a reorder, never a reload.
    expect(t.engine.calls.filter(c => c === 'load')).toHaveLength(1);
    expect(t.engine.index).toBe(1);
    expect(t.store.getState().currentId).toBe('Music/s1.mp3');
    expect(t.store.getState().playing).toBe(true);
  });

  it('keeps the same song in the queue more than once', async () => {
    const t = setup();
    await t.start(0);
    t.store.addToQueue([song('x')]);
    t.store.addToQueue([song('x')]);
    t.store.playNext([song(0)]);
    await t.settle();
    expect(t.order().slice(0, 5)).toEqual(['0', '0', 'x', 'x', '1']);
    expect(t.engine.index).toBe(0);
    // Natural advance onto the copy of the playing song moves the index.
    t.clock.t += 1000;
    t.engine.finishTrack();
    await t.settle();
    expect(t.view().index).toBe(1);
    expect(t.view().upNext).toBe(2);
    expect(t.store.getState().currentId).toBe('Music/s0.mp3');
    t.engine.finishTrack();
    await t.settle();
    expect(t.view()).toMatchObject({ index: 2, upNext: 1 });
    expect(t.store.getState().currentId).toBe('Music/sx.mp3');
  });

  it('Next uses up "Playing next" songs one by one', async () => {
    const t = setup(3);
    await t.start(0);
    t.store.addToQueue([song('x'), song('y')]);
    await t.settle();
    expect(t.view().upNext).toBe(2);
    t.store.next();
    await t.settle();
    expect(t.view()).toMatchObject({ index: 1, upNext: 1 });
    t.store.next();
    await t.settle();
    expect(t.view()).toMatchObject({ index: 2, upNext: 0 });
    expect(t.store.getState().currentId).toBe('Music/sy.mp3');
  });

  it('ignores unavailable songs (INV-4) and never changes the list it came from', async () => {
    const t = setup(3);
    const list = [...t.songs];
    await t.start(0, list);
    t.store.playNext([song('x', { available: false })]);
    t.store.addToQueue([song('y')]);
    await t.settle();
    expect(t.order()).toEqual(['0', 'y', '1', '2']);
    expect(list).toEqual(t.songs);
    expect(list).toHaveLength(3);
  });

  it('with an empty player the songs load paused (INV-3)', async () => {
    const t = setup(3);
    t.store.playNext([song('x'), song('y')]);
    await t.settle();
    expect(t.store.getState()).toMatchObject({
      currentId: 'Music/sx.mp3',
      playing: false,
    });
    expect(t.engine.playing).toBe(false);
    expect(t.engine.calls).not.toContain('play');
    expect(t.order()).toEqual(['x', 'y']);
  });

  it('a new list started by a tap replaces the queue (UX Interactions)', async () => {
    const t = setup();
    await t.start(0);
    t.store.addToQueue([song('x')]);
    await t.settle();
    t.store.playFrom(t.songs, 'Music/s3.mp3');
    await t.settle();
    expect(t.order()).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(t.view().upNext).toBe(0);
  });
});

describe('reorder, remove, clear, jump (E04-REQ-57, 58, 63, 64)', () => {
  it('moves a row within and across groups and keeps the playing song going', async () => {
    const t = setup();
    await t.start(0);
    t.store.addToQueue([song('x'), song('y')]);
    await t.settle();
    // order 0 x y 1 2 3 4 5, upNext 2
    t.store.moveInQueue(5, 2); // 3 leaves "Next from" and lands inside Playing next
    await t.settle();
    expect(t.order()).toEqual(['0', 'x', '3', 'y', '1', '2', '4', '5']);
    expect(t.view().upNext).toBe(3);
    t.store.moveInQueue(1, 5); // x leaves Playing next
    await t.settle();
    expect(t.order()).toEqual(['0', '3', 'y', '1', '2', 'x', '4', '5']);
    expect(t.view().upNext).toBe(2);
    expect(t.engineOrder()).toEqual(t.order());
    expect(t.engine.calls.filter(c => c === 'load')).toHaveLength(1);
    expect(t.engine.index).toBe(0);
    expect(t.store.getState().playing).toBe(true);
  });

  it('ignores moves of the current song and out of range', async () => {
    const t = setup();
    await t.start(2);
    const before = t.order();
    t.store.moveInQueue(2, 4);
    t.store.moveInQueue(3, 2);
    t.store.moveInQueue(3, 99);
    t.store.moveInQueue(3, 3);
    await t.settle();
    expect(t.order()).toEqual(before);
    expect(t.engine.calls).not.toContain('reorder');
  });

  it('removes an upcoming song, from either group', async () => {
    const t = setup(4);
    await t.start(0);
    t.store.addToQueue([song('x'), song('y')]);
    await t.settle();
    t.store.removeFromQueue(2); // y
    t.store.removeFromQueue(3); // 2
    await t.settle();
    expect(t.order()).toEqual(['0', 'x', '1', '3']);
    expect(t.view().upNext).toBe(1);
    expect(t.engineOrder()).toEqual(t.order());
  });

  it('removing the current song plays the next one', async () => {
    const t = setup(4);
    await t.start(1);
    t.store.removeFromQueue(1);
    await t.settle();
    expect(t.order()).toEqual(['0', '2', '3']);
    expect(t.store.getState()).toMatchObject({
      currentId: 'Music/s2.mp3',
      playing: true,
    });
    expect(t.engine.tracks[t.engine.index].id).toBe('Music/s2.mp3');
    expect(t.engine.playing).toBe(true);
    expect(t.view()).toMatchObject({ index: 1, upNext: 0 });
  });

  it('removing the current song takes the first Playing next song and shrinks that group', async () => {
    const t = setup(3);
    await t.start(0);
    t.store.addToQueue([song('x')]);
    await t.settle();
    t.store.removeFromQueue(0);
    await t.settle();
    expect(t.store.getState().currentId).toBe('Music/sx.mp3');
    expect(t.view().upNext).toBe(0);
  });

  it('removing the last song waits on the one before it, paused; the only song empties the player', async () => {
    const t = setup(2);
    await t.start(1);
    t.store.removeFromQueue(1);
    await t.settle();
    expect(t.store.getState()).toMatchObject({
      currentId: 'Music/s0.mp3',
      playing: false,
    });
    t.store.removeFromQueue(0);
    await t.settle();
    expect(t.store.getState()).toMatchObject({ currentId: null, queue: [] });
    expect(t.engine.tracks).toEqual([]);
  });

  it('Clear removes upcoming songs and the current one plays on', async () => {
    const t = setup(5);
    await t.start(2);
    t.store.addToQueue([song('x')]);
    await t.settle();
    t.store.clearUpcoming();
    await t.settle();
    expect(t.order()).toEqual(['0', '1', '2']);
    expect(t.view()).toMatchObject({ index: 2, upNext: 0 });
    expect(t.engineOrder()).toEqual(['0', '1', '2']);
    expect(t.engine.index).toBe(2);
    expect(t.engine.playing).toBe(true);
    expect(t.engine.calls.filter(c => c === 'load')).toHaveLength(1);
  });

  it('tapping a row jumps to that song and uses up the Playing next songs it passes', async () => {
    const t = setup(4);
    await t.start(0);
    t.store.addToQueue([song('x'), song('y')]);
    await t.settle();
    t.store.jumpToQueue(2); // y
    await t.settle();
    expect(t.store.getState()).toMatchObject({
      currentId: 'Music/sy.mp3',
      playing: true,
    });
    expect(t.view()).toMatchObject({ index: 2, upNext: 0 });
    expect(t.engine.tracks[t.engine.index].id).toBe('Music/sy.mp3');
    t.store.jumpToQueue(2); // the current row does nothing
    await t.settle();
    expect(t.engine.skips).toEqual([2]);
  });

  it('jumps to the right copy of a song queued twice', async () => {
    const t = setup(3);
    await t.start(0);
    t.store.addToQueue([song(1)]);
    await t.settle();
    // order 0 1 1 2 (first "1" added by the listener)
    t.store.jumpToQueue(2);
    await t.settle();
    expect(t.view().index).toBe(2);
    expect(t.engine.index).toBe(2);
  });
});

describe('shuffle with queue edits (AD-3)', () => {
  const random = () => 0.3;

  it('keeps Playing next after the current song when shuffle goes on and off', async () => {
    const t = setup(5, random);
    await t.start(1);
    t.store.addToQueue([song('x'), song('y')]);
    await t.settle();
    t.store.setShuffle(true);
    await t.settle();
    expect(t.order().slice(0, 3)).toEqual(['1', 'x', 'y']);
    expect(t.view()).toMatchObject({ index: 0, upNext: 2 });
    expect([...t.order()].sort()).toEqual(['0', '1', '2', '3', '4', 'x', 'y']);
    t.store.setShuffle(false);
    await t.settle();
    expect(t.order()).toEqual(['0', '1', 'x', 'y', '2', '3', '4']);
    expect(t.view()).toMatchObject({ index: 1, upNext: 2 });
  });

  it('a song removed while shuffled stays gone when shuffle goes off', async () => {
    const t = setup(5, random);
    await t.start(0);
    t.store.setShuffle(true);
    await t.settle();
    const victim = t.view().ids[2];
    t.store.removeFromQueue(2);
    await t.settle();
    t.store.setShuffle(false);
    await t.settle();
    expect(t.view().ids).not.toContain(victim);
    expect(t.view().ids).toHaveLength(4);
  });

  it('Clear while shuffled leaves only the current song after shuffle off', async () => {
    const t = setup(5, random);
    await t.start(2);
    t.store.setShuffle(true);
    t.store.clearUpcoming();
    await t.settle();
    t.store.setShuffle(false);
    await t.settle();
    expect(t.order()).toEqual(['2']);
  });
});

describe('moves inside and out of Playing next', () => {
  async function withRun() {
    const t = setup(4);
    await t.start(0);
    t.store.addToQueue([song('x'), song('y')]);
    await t.settle();
    return t; // 0 x y 1 2 3, upNext 2
  }

  it('moving a row down inside the run keeps it in the run', async () => {
    const t = await withRun();
    t.store.moveInQueue(1, 2);
    await t.settle();
    expect(t.order()).toEqual(['0', 'y', 'x', '1', '2', '3']);
    expect(t.view().upNext).toBe(2);
  });

  it('moving a row up inside the run, or to the top, keeps it in the run', async () => {
    const t = await withRun();
    t.store.moveInQueue(2, 1);
    expect(t.view().upNext).toBe(2);
    t.store.moveInQueue(2, 1);
    await t.settle();
    expect(t.order()).toEqual(['0', 'x', 'y', '1', '2', '3']);
    t.store.moveInQueue(2, 1);
    expect(t.view().upNext).toBe(2);
  });

  it('dragging the last run row below the run makes it a Next from song', async () => {
    const t = await withRun();
    t.store.moveInQueue(2, 3);
    await t.settle();
    expect(t.order()).toEqual(['0', 'x', '1', 'y', '2', '3']);
    expect(t.view().upNext).toBe(1);
    t.store.moveInQueue(1, 4);
    await t.settle();
    expect(t.view().upNext).toBe(0);
  });
});

describe('shuffle off rebuilds the original order after edits', () => {
  const random = () => 0.3;
  const shuffledSetup = async (start = 1) => {
    const t = setup(5, random);
    await t.start(start);
    t.store.addToQueue([song('x'), song('y')]);
    await t.settle();
    t.store.setShuffle(true);
    await t.settle();
    return t;
  };
  const off = async (t: ReturnType<typeof setup>) => {
    t.store.setShuffle(false);
    await t.settle();
    return t.order();
  };

  it('(a) a Next from row moved into Playing next is not duplicated', async () => {
    const t = await shuffledSetup();
    const moved = t.view().ids[4];
    t.store.moveInQueue(4, 2);
    await t.settle();
    expect(t.view().upNext).toBe(3);
    const order = await off(t);
    expect(order.filter(i => `Music/s${i}.mp3` === moved)).toHaveLength(1);
    expect(order).toHaveLength(7);
    expect(order.slice(order.indexOf('1'), order.indexOf('1') + 4)).toContain(
      moved.replace(/^Music\/s|\.mp3$/g, ''),
    );
  });

  it('(b) a Playing next song moved out of the run is not lost', async () => {
    const t = await shuffledSetup();
    t.store.moveInQueue(2, 5); // y leaves the run
    await t.settle();
    expect(t.view().upNext).toBe(1);
    const order = await off(t);
    expect(order).toHaveLength(7);
    expect(order).toContain('y');
    expect(order.indexOf('x')).toBe(order.indexOf('1') + 1);
  });

  it('(c) shuffle off from a listener-added current song restores the original order', async () => {
    const t = setup(4, random);
    await t.start(0);
    t.store.addToQueue([song(2)]); // a second copy of 2, added by the listener
    await t.settle();
    t.store.setShuffle(true);
    await t.settle();
    t.store.removeFromQueue(0); // current (0) goes; the added 2 plays
    await t.settle();
    expect(t.view().ids[t.view().index]).toBe('Music/s2.mp3');
    const order = await off(t);
    // Original order, the listener's 2 taking the place of the library 2: no duplicate.
    expect(order).toEqual(['1', '2', '3']);
    expect(t.view().ids[t.view().index]).toBe('Music/s2.mp3');
  });

  it('(d) shuffle on with a listener-added current song leaves no library copy upcoming', async () => {
    const t = setup(4, random);
    await t.start(0);
    t.store.addToQueue([song(2)]);
    await t.settle();
    t.store.next();
    await t.settle();
    expect(t.view().index).toBe(1);
    t.store.setShuffle(true);
    await t.settle();
    const upcoming = t.view().ids.slice(1);
    expect(upcoming).not.toContain('Music/s2.mp3');
    expect(upcoming).toHaveLength(3);
  });

  it('(e) removing a repeated copy while shuffled keeps the other copy', async () => {
    const t = setup(4, random);
    await t.start(0);
    t.store.addToQueue([song(2)]); // listener copy of a library song
    await t.settle();
    t.store.setShuffle(true);
    await t.settle();
    const at = t
      .view()
      .ids.findIndex((id, i) => i > 1 && id === 'Music/s2.mp3');
    t.store.removeFromQueue(1); // the listener-added copy
    await t.settle();
    expect(at).toBeGreaterThan(1);
    expect(t.view().ids.filter(id => id === 'Music/s2.mp3')).toHaveLength(1);
    const order = await off(t);
    expect(order).toEqual(['0', '1', '2', '3']);
  });
});

describe('unplayable and rescan interplay (INV-4)', () => {
  it('a rescan that drops a song keeps the groups right', async () => {
    const t = setup(4);
    await t.start(0);
    t.store.addToQueue([song('x'), song('y')]);
    await t.settle();
    t.store.prune([...t.songs, song('y')]); // x is no longer available
    await t.settle();
    expect(t.order()).toEqual(['0', 'y', '1', '2', '3']);
    expect(t.view()).toMatchObject({ index: 0, upNext: 1 });
  });
});

describe('large queue (E04-REQ-67)', () => {
  it('edits a 5,000 song queue quickly', async () => {
    const t = setup(5000);
    await t.start(10);
    const began = Date.now();
    t.store.addToQueue([song('x')]);
    t.store.moveInQueue(4000, 12);
    t.store.removeFromQueue(2000);
    await t.settle();
    expect(t.view().ids).toHaveLength(5000);
    expect(Date.now() - began).toBeLessThan(2000);
    const sections = buildQueue(t.view(), id => t.store.songFor(id));
    expect(sections.playingNext).toHaveLength(1);
    expect(sections.playingNext.length + sections.nextFrom.length).toBe(4989);
  });
});

describe('queue sections and drag math', () => {
  const view = { ids: ['a', 'b', 'c', 'd', 'e'], index: 1, upNext: 1 };
  const byId = new Map(
    ['a', 'b', 'c', 'd', 'e'].map(id => [id, song(id, { trackId: id })]),
  );

  it('groups rows, leaves out unavailable songs and reads positions (E04-REQ-68, 69)', () => {
    byId.set('d', song('d', { trackId: 'd', available: false }));
    const s = buildQueue(view, id => byId.get(id));
    expect(s.current?.trackId).toBe('b');
    expect(s.playingNext.map(r => r.song.trackId)).toEqual(['c']);
    expect(s.nextFrom.map(r => r.song.trackId)).toEqual(['e']);
    expect(s.nextFrom[0]).toMatchObject({ position: 4, rank: 2, total: 2 });
    byId.set('d', song('d', { trackId: 'd' }));
  });

  it('turns Move up, Move down and Move to top into positions', () => {
    const s = buildQueue(view, id => byId.get(id));
    const rows = [...s.playingNext, ...s.nextFrom];
    expect(moveTarget(rows, rows[2], 'top')).toBe(2);
    expect(moveTarget(rows, rows[2], 'up')).toBe(3);
    expect(moveTarget(rows, rows[0], 'up')).toBeNull();
    expect(moveTarget(rows, rows[0], 'top')).toBeNull();
    expect(moveTarget(rows, rows[2], 'down')).toBeNull();
    expect(moveTarget(rows, rows[0], 'down')).toBe(3);
  });

  it('finds where a dragged row lands, across a header', () => {
    const items: DragItem[] = [
      { kind: 'header', height: 44 },
      { kind: 'row', height: 64, position: 2 },
      { kind: 'row', height: 64, position: 3 },
      { kind: 'header', height: 44 },
      { kind: 'row', height: 64, position: 4 },
    ];
    expect(dragTarget(items, 1, 0)).toBe(2);
    expect(dragTarget(items, 1, 64)).toBe(3);
    expect(dragTarget(items, 1, 64 + 44 + 64)).toBe(4);
    expect(dragTarget(items, 4, -500)).toBe(2);
    expect(dragTarget(items, 1, 900)).toBe(4);
    expect(dragTarget(items, 0, 10)).toBeNull();
  });
});
