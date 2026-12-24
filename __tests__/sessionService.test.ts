import { SqliteRepositories } from '../src/adapters/db/SqliteRepositories';
import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import { PlaybackService } from '../src/domain/services/PlaybackService';
import {
  SessionService,
  parseSnapshot,
} from '../src/domain/services/SessionService';
import { FakeFileSystem } from '../test-utils/fakes';
import { FakePlayerEngine } from '../test-utils/FakePlayerEngine';
import { NodeSqliteDriver } from '../test-utils/NodeSqliteDriver';

const id = (i: number | string) => `Music/s${i}.mp3`;

async function library(count = 6) {
  const driver = new NodeSqliteDriver();
  const repo = new SqliteRepositories(driver);
  await repo.runMigrations();
  const rows = [...Array.from({ length: count }, (_, i) => i), 'x'].map(i => ({
    trackId: id(i),
    sizeBytes: 100,
    mtimeMs: 1,
    title: `Song ${i}`,
    artist: 'Artist',
    album: 'Album',
    albumArtist: '',
    trackNo: null,
    discNo: null,
    genre: null,
    durationMs: 200000,
    artPath: null,
  }));
  await repo.upsertTracks(rows);
  return { driver, repo };
}

type Repo = SqliteRepositories;

/** One app run: engine, store, playback and session over the same database. */
function run(
  repo: Repo,
  files: FakeFileSystem,
  over: { sessions?: Repo } = {},
) {
  const engine = new FakePlayerEngine();
  const store = new NowPlayingStore();
  const clock = { t: 5_000_000 };
  const playback = new PlaybackService({
    engine,
    store,
    files,
    documentsDir: async () => '/docs',
    now: () => clock.t,
    random: () => 0.4,
  });
  const writes: string[] = [];
  const sessions = over.sessions ?? repo;
  const counting = {
    loadSession: () => sessions.loadSession(),
    clearSession: () => sessions.clearSession(),
    saveSession: async (p: string, at: number) => {
      writes.push(p);
      await sessions.saveSession(p, at);
    },
  };
  const session = new SessionService({
    sessions: counting,
    library: repo,
    files,
    store,
    playback,
    now: () => clock.t,
  });
  const settle = async () => {
    for (let i = 0; i < 8; i++) {
      await playback.idle();
      await session.idle();
    }
  };
  const tick = (positionMs: number, seconds = 1) => {
    clock.t += seconds * 1000;
    engine.emit({ type: 'progress', positionMs, durationMs: 200000 });
  };
  const songs = async () =>
    (await repo.listSongs()).filter(s => s.trackId !== id('x'));
  const last = () => JSON.parse(writes[writes.length - 1]);
  return {
    engine,
    store,
    clock,
    playback,
    session,
    writes,
    settle,
    tick,
    songs,
    last,
  };
}

function disk(count = 6) {
  const files = new FakeFileSystem();
  for (let i = 0; i < count; i++) {
    files.addFile(id(i));
  }
  files.addFile(id('x'));
  return files;
}

const extra = (i: string): LibrarySong => ({
  trackId: id(i),
  title: i,
  artist: 'A',
  album: 'B',
  durationMs: 1000,
  artPath: null,
  available: true,
});

describe('saving the session (E04-REQ-70)', () => {
  it('saves on song change, pause, queue edits and mode changes, with the position', async () => {
    const { repo } = await library();
    const a = run(repo, disk());
    await a.session.start();
    const list = await a.songs();
    a.store.playFrom(list, id(2));
    await a.settle();
    expect(a.writes.length).toBeGreaterThan(0);
    expect(a.last()).toMatchObject({ v: 1, index: 2, positionMs: 0 });
    // Not a write per second.
    const before = a.writes.length;
    a.tick(1000);
    a.tick(2000);
    await a.settle();
    expect(a.writes).toHaveLength(before);
    // Pause saves the position.
    a.tick(40000, 10);
    a.store.togglePlaying();
    await a.settle();
    expect(a.last().positionMs).toBe(40000);
    // Song change.
    a.store.next();
    await a.settle();
    expect(a.last()).toMatchObject({ index: 3, positionMs: 0 });
    // Queue edit and modes.
    a.store.addToQueue([extra('x')]);
    await a.settle();
    expect(a.last()).toMatchObject({ upNext: 1 });
    expect(a.last().order[4]).toBe(id('x'));
    a.store.setRepeat('all');
    a.playback.setRate(1.5);
    await a.settle();
    expect(a.last()).toMatchObject({ repeat: 'all', rate: 1.5 });
  });

  it('saves every 30 s while playing, using the clock (fake clock)', async () => {
    const { repo } = await library();
    const a = run(repo, disk());
    await a.session.start();
    a.store.playFrom(await a.songs(), id(0));
    await a.settle();
    const base = a.writes.length;
    for (let s = 1; s <= 29; s++) {
      a.tick(s * 1000);
    }
    await a.settle();
    expect(a.writes).toHaveLength(base);
    a.tick(30000);
    await a.settle();
    expect(a.writes).toHaveLength(base + 1);
    expect(a.last().positionMs).toBe(30000);
    for (let s = 31; s <= 59; s++) {
      a.tick(s * 1000);
    }
    await a.settle();
    expect(a.writes).toHaveLength(base + 1);
    a.tick(60000);
    await a.settle();
    expect(a.writes).toHaveLength(base + 2);
    expect(a.last().positionMs).toBe(60000);
  });

  it('does not save by time while paused, and saves on entering the background', async () => {
    const { repo } = await library();
    const a = run(repo, disk());
    await a.session.start();
    a.store.playFrom(await a.songs(), id(0));
    await a.settle();
    a.tick(10000);
    a.store.togglePlaying();
    await a.settle();
    const base = a.writes.length;
    a.tick(50000, 60);
    await a.settle();
    expect(a.writes).toHaveLength(base);
    a.session.saveNow();
    await a.settle();
    expect(a.writes).toHaveLength(base + 1);
  });

  it('keeps only relative track ids in the snapshot (INV-2)', async () => {
    const { repo } = await library();
    const a = run(repo, disk());
    await a.session.start();
    a.store.playFrom(await a.songs(), id(1));
    await a.settle();
    const raw = (await repo.loadSession())!;
    expect(raw).not.toMatch(/file:|\/docs|\/var\//);
    expect(JSON.parse(raw).order[0]).toBe(id(0));
  });

  it('a failed write is ignored and the next event saves again', async () => {
    const { repo } = await library();
    let fail = true;
    const flaky = Object.create(repo) as Repo;
    flaky.saveSession = async (p: string, at: number) => {
      if (fail) {
        throw new Error('disk full');
      }
      await repo.saveSession(p, at);
    };
    const a = run(repo, disk(), { sessions: flaky });
    await a.session.start();
    a.store.playFrom(await a.songs(), id(0));
    await a.settle();
    expect(await repo.loadSession()).toBeNull();
    fail = false;
    a.store.next();
    await a.settle();
    expect(JSON.parse((await repo.loadSession())!).index).toBe(1);
  });

  it('clears the snapshot when the player is emptied', async () => {
    const { repo } = await library();
    const a = run(repo, disk());
    await a.session.start();
    a.store.playFrom(await a.songs(), id(0));
    await a.settle();
    expect(await repo.loadSession()).not.toBeNull();
    a.store.prune([]); // every file is gone
    await a.settle();
    expect(await repo.loadSession()).toBeNull();
  });
});

describe('restoring the session (E04-REQ-71, 72, 77)', () => {
  async function saved() {
    const lib = await library();
    const files = disk();
    const a = run(lib.repo, files);
    await a.session.start();
    a.store.playFrom(await a.songs(), id(2));
    await a.settle();
    a.store.addToQueue([extra('x')]);
    a.store.setShuffle(true);
    a.store.setRepeat('all');
    a.playback.setRate(1.25);
    await a.settle();
    a.tick(61000, 61);
    a.session.saveNow();
    await a.settle();
    return { ...lib, files, a };
  }

  it('shows the last song at its position, paused, with queue and modes back', async () => {
    const { repo, files, a } = await saved();
    const queueBefore = a.store.getQueueView();
    // "Kill" the app: a brand new engine, store and services.
    const b = run(repo, files);
    await b.session.start();
    await b.settle();
    expect(b.store.getState()).toMatchObject({
      currentId: id(2),
      playing: false,
      queue: queueBefore.ids,
    });
    expect(b.store.getProgress()).toEqual({
      positionMs: 61000,
      durationMs: 200000,
    });
    expect(b.store.getModes()).toEqual({
      shuffle: true,
      repeat: 'all',
      rate: 1.25,
    });
    expect(b.store.getQueueView()).toEqual(queueBefore);
    // The engine has it loaded at the position, and nothing plays.
    expect(b.engine.tracks.map(t => t.id)).toEqual(queueBefore.ids);
    expect(b.engine.positionMs).toBe(61000);
    expect(b.engine.playing).toBe(false);
    expect(b.engine.calls).not.toContain('play');
    expect(b.engine.repeat).toBe('all');
    // A saved speed is not sent to the engine while paused (INV-3); play applies it.
    expect(b.engine.rate).toBe(1);
    expect(b.engine.calls.some(c => c.startsWith('rate:'))).toBe(false);
    // Pressing play starts it.
    b.store.togglePlaying();
    await b.settle();
    expect(b.engine.playing).toBe(true);
    expect(b.engine.rate).toBe(1.25);
  });

  it('turns shuffle off to the original order after a restore', async () => {
    const { repo, files } = await saved();
    const b = run(repo, files);
    await b.session.start();
    b.store.setShuffle(false);
    await b.settle();
    expect(b.store.getQueueView().ids).toEqual([
      id(0),
      id(1),
      id(2),
      id('x'),
      id(3),
      id(4),
      id(5),
    ]);
  });

  it('does not wait for a library scan (E04-REQ-77)', async () => {
    const { repo, files } = await saved();
    const b = run(repo, files);
    // A scan that has started and does not finish until the test lets it.
    let finishScan!: () => void;
    let scanDone = false;
    const scan = new Promise<void>(resolve => {
      finishScan = resolve;
    }).then(() => {
      scanDone = true;
    });
    await b.session.start();
    expect(scanDone).toBe(false);
    expect(b.store.getState().currentId).toBe(id(2));
    await b.settle();
    expect(scanDone).toBe(false);
    expect(b.engine.tracks.length).toBeGreaterThan(0);
    finishScan();
    await scan;
    expect(scanDone).toBe(true);
  });

  it('drops queued songs whose file is missing and keeps the rest (E04-REQ-73)', async () => {
    const { repo, files } = await saved();
    files.remove(id(1)); // history
    files.remove(id(4));
    files.remove(id('x')); // the Playing next song
    const b = run(repo, files);
    await b.session.start();
    const ids = b.store.getQueueView().ids;
    expect(ids).not.toContain(id(1));
    expect(ids).not.toContain(id(4));
    expect(ids).not.toContain(id('x'));
    expect(b.store.getState().currentId).toBe(id(2));
    expect(b.store.getQueueView().upNext).toBe(0);
    expect(b.store.getQueueView().ids[b.store.getQueueView().index]).toBe(
      id(2),
    );
    await b.settle();
    expect(b.engine.tracks.map(t => t.id)).toEqual(ids);
  });

  it('starts with an empty player when the current song is missing (E04-REQ-74)', async () => {
    const { repo, files } = await saved();
    files.remove(id(2));
    const b = run(repo, files);
    await b.session.start();
    expect(b.store.getState()).toMatchObject({ currentId: null, queue: [] });
    expect(b.engine.calls).toEqual([]);
    expect(await repo.loadSession()).toBeNull();
  });

  it('starts the song at 0:00 when the position is past its end (E04-REQ-75)', async () => {
    const { repo, files } = await saved();
    await repo.saveSession(
      JSON.stringify({
        ...JSON.parse((await repo.loadSession())!),
        positionMs: 999999,
      }),
      1,
    );
    const b = run(repo, files);
    await b.session.start();
    expect(b.store.getProgress().positionMs).toBe(0);
    expect(b.engine.positionMs).toBe(0);
    expect(b.engine.playing).toBe(false);
  });

  it.each([
    ['not json', '{oops'],
    ['wrong shape', JSON.stringify({ v: 1, order: 'a' })],
    [
      'index out of range',
      JSON.stringify({
        v: 1,
        order: [id(0)],
        original: [],
        index: 4,
        shuffle: false,
        repeat: 'off',
        rate: 1,
      }),
    ],
    [
      'bad repeat',
      JSON.stringify({
        v: 1,
        order: [id(0)],
        original: [],
        index: 0,
        shuffle: false,
        repeat: 'sometimes',
        rate: 1,
      }),
    ],
    [
      'future version',
      JSON.stringify({
        v: 9,
        order: [id(0)],
        original: [],
        index: 0,
        shuffle: false,
        repeat: 'off',
        rate: 1,
      }),
    ],
    ['truncated', '{"v":1,"order":["Music/s0.mp3","Mus'],
  ])(
    'ignores an unreadable session (%s) and starts clean (E04-REQ-76)',
    async (_name, raw) => {
      const { repo } = await library();
      await repo.saveSession(raw, 1);
      const b = run(repo, disk());
      await b.session.start();
      expect(b.store.getState()).toMatchObject({
        currentId: null,
        playing: false,
      });
      expect(b.engine.calls).toEqual([]);
      expect(await repo.loadSession()).toBeNull();
      // And saving works again afterwards.
      b.store.playFrom(await b.songs(), id(1));
      await b.settle();
      expect(JSON.parse((await repo.loadSession())!).index).toBe(1);
    },
  );

  it('a song the listener started before the restore finished wins', async () => {
    const { repo, files } = await saved();
    const b = run(repo, files);
    b.store.playFrom(await b.songs(), id(5));
    await b.session.start();
    await b.settle();
    expect(b.store.getState().currentId).toBe(id(5));
    expect(b.engine.playing).toBe(true);
  });

  it('a kill during a save leaves the older snapshot whole, or none (AD-9)', async () => {
    const lib = await library();
    const files = disk();
    const a = run(lib.repo, files);
    await a.session.start();
    a.store.playFrom(await a.songs(), id(1));
    await a.settle();
    const good = await lib.repo.loadSession();
    // The next write dies halfway: the single-row statement never half-applies.
    const original = lib.driver.execute.bind(lib.driver);
    lib.driver.execute = async (sql, params) => {
      if (sql.includes('session_snapshot')) {
        throw new Error('killed');
      }
      return original(sql, params);
    };
    a.store.next();
    await a.settle();
    lib.driver.execute = original;
    expect(await lib.repo.loadSession()).toBe(good);
    const b = run(lib.repo, files);
    await b.session.start();
    expect(b.store.getState().currentId).toBe(id(1));
    // No snapshot at all also starts clean.
    await lib.repo.clearSession();
    const c = run(lib.repo, files);
    await c.session.start();
    expect(c.store.getState().currentId).toBeNull();
  });
});

describe('saving around a restore', () => {
  it('a background save while restore runs does not wipe the snapshot', async () => {
    const lib = await library();
    const files = disk();
    const a = run(lib.repo, files);
    await a.session.start();
    a.store.playFrom(await a.songs(), id(2));
    await a.settle();
    const saved = await lib.repo.loadSession();
    const b = run(lib.repo, files);
    const starting = b.session.start();
    b.session.saveNow(); // app goes to the background mid-restore
    await starting;
    await b.settle();
    expect(b.store.getState().currentId).toBe(id(2));
    expect(JSON.parse((await lib.repo.loadSession())!).index).toBe(2);
    expect(saved).not.toBeNull();
  });

  it('a song the listener starts during the restore is saved when it ends', async () => {
    const lib = await library();
    const files = disk();
    const b = run(lib.repo, files);
    const starting = b.session.start();
    b.store.playFrom(await b.songs(), id(4));
    await starting;
    await b.settle();
    expect(JSON.parse((await lib.repo.loadSession())!).index).toBe(4);
  });

  it('stop() during start() leaves nothing listening', async () => {
    const lib = await library();
    const files = disk();
    const b = run(lib.repo, files);
    const starting = b.session.start();
    b.session.stop();
    await starting;
    b.store.playFrom(await b.songs(), id(1));
    await b.settle();
    expect(b.writes).toHaveLength(0);
    expect(await lib.repo.loadSession()).toBeNull();
  });

  it('the first write after a song change has the new song at 0:00, not the old position', async () => {
    const lib = await library();
    const a = run(lib.repo, disk());
    await a.session.start();
    a.store.playFrom(await a.songs(), id(0));
    await a.settle();
    a.tick(40000, 40);
    a.store.playFrom(await a.songs(), id(3));
    await a.settle();
    const first = a.writes.map(w => JSON.parse(w)).find(w => w.index === 3);
    expect(first).toMatchObject({ index: 3, positionMs: 0 });
    a.tick(7000);
    a.store.next();
    await a.settle();
    expect(JSON.parse(a.writes[a.writes.length - 1])).toMatchObject({
      index: 4,
      positionMs: 0,
    });
  });
});

describe('parseSnapshot', () => {
  const base = {
    v: 1,
    order: ['a', 'b', 'c'],
    original: ['a', 'b', 'c'],
    index: 1,
    upNext: 9,
    positionMs: -5,
    shuffle: false,
    repeat: 'off',
    rate: 'fast',
  };

  it('clamps odd numbers instead of rejecting a usable session', () => {
    expect(parseSnapshot(JSON.stringify(base))).toMatchObject({
      upNext: 1,
      positionMs: 0,
      rate: 1,
    });
  });

  it('rejects non-objects and non-string ids', () => {
    expect(parseSnapshot('null')).toBeNull();
    expect(parseSnapshot('[]')).toBeNull();
    expect(
      parseSnapshot(JSON.stringify({ ...base, order: ['a', 3] })),
    ).toBeNull();
  });
});
