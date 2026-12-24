import { SqliteRepositories } from '../src/adapters/db/SqliteRepositories';
import { SCAN_MAX_DEPTH } from '../src/domain/constants';
import { ScanService, type Clock } from '../src/domain/services/ScanService';
import { FakeFileSystem, FakeTagReader, tagsOf } from '../test-utils/fakes';
import { NodeSqliteDriver } from '../test-utils/NodeSqliteDriver';

async function setup() {
  const driver = new NodeSqliteDriver();
  const store = new SqliteRepositories(driver);
  await store.runMigrations();
  const fs = new FakeFileSystem();
  const tags = new FakeTagReader();
  const timers: (() => void)[] = [];
  const clock = {
    t: 0,
    now() {
      return this.t;
    },
    after(_ms: number, fn: () => void) {
      timers.push(fn);
      return () => {
        timers.splice(timers.indexOf(fn), 1);
      };
    },
  };
  const scanner = new ScanService(fs, tags, store, clock as Clock);
  return { driver, store, fs, tags, clock, timers, scanner };
}

const ids = async (s: SqliteRepositories) => (await s.trackIds()).sort();

describe('scan: what is listed (E02-REQ-01, 02, 03)', () => {
  it('lists mp3, m4a and flac, including a subfolder, and ignores .ogg', async () => {
    const { fs, store, scanner } = await setup();
    fs.addFile('a.mp3')
      .addFile('b.M4A')
      .addFile('Rock/c.flac')
      .addFile('d.ogg')
      .addFile('notes.txt');
    const result = await scanner.requestScan();
    expect(await ids(store)).toEqual(['Rock/c.flac', 'a.mp3', 'b.M4A']);
    expect(result).toMatchObject({ found: 3, added: 3, removed: 0 });
    // Songs were found, so the "No supported music" copy is not wanted.
    expect(scanner.getState().unsupportedFormats).toEqual([]);
  });

  it('keeps cached songs available while a scan runs', async () => {
    const { fs, store, scanner } = await setup();
    fs.addFile('a.mp3');
    await scanner.requestScan();
    fs.addFile('b.mp3');
    const during: Promise<number>[] = [];
    fs.onStat = () => during.push(store.countTracks());
    await scanner.requestScan();
    expect(await during[0]).toBe(1);
    expect(await store.countTracks()).toBe(2);
  });

  it('keeps songs of a folder that cannot be listed and removes nothing when the root fails', async () => {
    const { fs, store, scanner } = await setup();
    fs.addFile('a.mp3').addFile('Sub/b.mp3');
    await scanner.requestScan();
    fs.failing.add('Sub');
    await scanner.requestScan();
    expect(await ids(store)).toEqual(['Sub/b.mp3', 'a.mp3']);
    fs.failing.add('');
    const result = await scanner.requestScan();
    expect(result).toBeNull();
    expect(scanner.getState().error).toContain('cannot list');
    expect(await ids(store)).toEqual(['Sub/b.mp3', 'a.mp3']);
  });
});

describe('scan: one at a time and progress (E02-REQ-04, 10)', () => {
  it('runs exactly one follow-up scan for requests made during a scan', async () => {
    const { fs, scanner } = await setup();
    fs.addFile('a.mp3');
    let lists = 0;
    const original = fs.listDirectory.bind(fs);
    let release!: () => void;
    const gate = new Promise<void>(r => (release = r));
    fs.listDirectory = async (p: string) => {
      lists += 1;
      if (lists === 1) {
        await gate;
      }
      return original(p);
    };
    const first = scanner.requestScan();
    const second = scanner.requestScan();
    const third = scanner.requestScan();
    release();
    await Promise.all([first, second, third]);
    expect(lists).toBe(2);
    expect(scanner.getState().phase).toBe('idle');
  });

  it('shows progress only after one second', async () => {
    const fast = await setup();
    fast.fs.addFile('a.mp3');
    await fast.scanner.requestScan();
    expect(fast.scanner.getState().showProgress).toBe(false);

    const slow = await setup();
    slow.fs.addFile('a.mp3').addFile('b.mp3');
    slow.tags.onRead = () => (slow.clock.t += 600);
    const seen: boolean[] = [];
    slow.scanner.subscribe(s => seen.push(s.showProgress));
    await slow.scanner.requestScan();
    expect(seen).toContain(true);
    expect(seen[0]).toBe(false);
  });
});

describe('scan: hidden files and loops (E02-REQ-05, 06)', () => {
  it('ignores hidden files and folders and macOS resource forks', async () => {
    const { fs, store, scanner } = await setup();
    fs.addFile('a.mp3')
      .addFile('._a.mp3')
      .addFile('.DS_Store')
      .addFile('.hid/b.mp3')
      .addFile('Sub/._c.flac');
    await scanner.requestScan();
    expect(await ids(store)).toEqual(['a.mp3']);
  });

  it('walks each folder once when a folder links back to its parent', async () => {
    const { fs, store, tags, scanner } = await setup();
    fs.addFile('A/a.mp3').addLink('A/loop', 'A').addLink('rootlink', '');
    await scanner.requestScan();
    expect(await ids(store)).toEqual(['A/a.mp3']);
    expect(tags.reads).toEqual(['A/a.mp3']);
  });

  it('walks 20 levels deep and stops below that', async () => {
    const { fs, store, scanner } = await setup();
    const deep = (n: number) =>
      Array.from({ length: n }, (_, i) => `d${i}`).join('/');
    fs.addFile(`${deep(SCAN_MAX_DEPTH)}/ok.mp3`).addFile(
      `${deep(SCAN_MAX_DEPTH + 1)}/too-deep.mp3`,
    );
    await scanner.requestScan();
    expect(await ids(store)).toEqual([`${deep(SCAN_MAX_DEPTH)}/ok.mp3`]);
  });
});

describe('scan: partial, changed and equal files (E02-REQ-07, 08, 09)', () => {
  it('skips a file that changes while it is read, then adds it on the next scan', async () => {
    const { fs, store, tags, scanner } = await setup();
    fs.addFile('grow.mp3', { size: 100 });
    tags.onRead = () => fs.touch('grow.mp3', 200, 2);
    const first = await scanner.requestScan();
    expect(first).toMatchObject({ added: 0, skipped: 1 });
    expect(await store.countTracks()).toBe(0);
    tags.onRead = undefined;
    await scanner.requestScan();
    expect(await ids(store)).toEqual(['grow.mp3']);
  });

  it('skips a zero-byte file and one whose tags cannot be read, and retries them', async () => {
    const { fs, store, tags, scanner } = await setup();
    fs.addFile('empty.mp3', { size: 0 }).addFile('bad.mp3').addFile('good.mp3');
    tags.damage('bad.mp3');
    const result = await scanner.requestScan();
    expect(result).toMatchObject({ added: 1, skipped: 2 });
    expect(tags.reads).not.toContain('empty.mp3');
    tags.tags.delete('bad.mp3');
    await scanner.requestScan();
    expect(await ids(store)).toEqual(['bad.mp3', 'good.mp3']);
  });

  it('reads tags again only when size or modified date changed', async () => {
    const { fs, store, tags, scanner } = await setup();
    fs.addFile('a.mp3', { size: 100, mtime: 1 }).addFile('b.mp3');
    await scanner.requestScan();
    tags.reads.length = 0;
    await scanner.requestScan();
    expect(tags.reads).toEqual([]);
    fs.touch('a.mp3', 100, 2);
    tags.tags.set('a.mp3', tagsOf({ title: 'New title' }));
    const result = await scanner.requestScan();
    expect(tags.reads).toEqual(['a.mp3']);
    expect(result).toMatchObject({ updated: 1, added: 0 });
    expect((await store.listSongs()).map(s => s.title)).toContain('New title');
  });

  it('lists two files with identical tags as two songs', async () => {
    const { fs, store, scanner } = await setup();
    fs.addFile('one/same.mp3').addFile('two/same.mp3');
    await scanner.requestScan();
    expect(await store.countTracks()).toBe(2);
  });
});

describe('scan: tags (E02-REQ-11, 12, 13)', () => {
  it('stores title, artist, album, album artist, track, disc and art', async () => {
    const { fs, driver, tags, scanner } = await setup();
    fs.addFile('a.mp3');
    tags.tags.set(
      'a.mp3',
      tagsOf({
        title: 'T',
        artist: 'A',
        album: 'Al',
        albumArtist: 'AA',
        trackNo: 3,
        discNo: 2,
        artPath: '/c/x.jpg',
      }),
    );
    await scanner.requestScan();
    const rows = await driver.execute(
      'SELECT t.title, a.name AS artist, al.title AS album, al.album_artist, t.track_no, t.disc_no, t.art_path FROM tracks t JOIN artists a ON a.id = t.artist_id JOIN albums al ON al.id = t.album_id',
    );
    expect(rows).toEqual([
      {
        title: 'T',
        artist: 'A',
        album: 'Al',
        album_artist: 'AA',
        track_no: 3,
        disc_no: 2,
        art_path: '/c/x.jpg',
      },
    ]);
  });

  it('falls back per field for a file with only a title', async () => {
    const { fs, store, tags, scanner } = await setup();
    fs.addFile('X/song one.mp3').addFile('X/no title.mp3');
    tags.tags.set(
      'X/song one.mp3',
      tagsOf({ title: 'Only title', artist: null, album: null }),
    );
    tags.tags.set('X/no title.mp3', tagsOf({ title: '  ', artist: 'Known' }));
    await scanner.requestScan();
    const songs = await store.listSongs();
    expect(songs.find(s => s.trackId === 'X/song one.mp3')).toMatchObject({
      title: 'Only title',
      artist: 'Unknown artist',
      album: 'Unknown album',
    });
    expect(songs.find(s => s.trackId === 'X/no title.mp3')).toMatchObject({
      title: 'no title',
      artist: 'Known',
      album: 'Album',
    });
  });
});

describe('scan: unreadable files (E02-REQ-14, 15, INV-5)', () => {
  it('does not read an iCloud file that is not downloaded, and keeps a known one', async () => {
    const { fs, store, tags, scanner } = await setup();
    fs.addFile('a.mp3').addFile('cloud.mp3', { notDownloaded: true });
    const first = await scanner.requestScan();
    expect(tags.reads).toEqual(['a.mp3']);
    expect(first).toMatchObject({ unavailable: 1, added: 1 });
    fs.addFile('b.mp3');
    fs.touch('a.mp3', 1000, 1);
    fs.nodes.set('a.mp3', {
      kind: 'file',
      sizeBytes: 1000,
      mtimeMs: 1,
      notDownloaded: true,
    });
    await scanner.requestScan();
    expect(await ids(store)).toEqual(['a.mp3', 'b.mp3']);
  });

  it('quarantines the file that was being read when the app died', async () => {
    const { fs, store, tags, scanner } = await setup();
    fs.addFile('crash.mp3').addFile('fine.mp3');
    // A previous run died while reading crash.mp3 on its own.
    await store.markInFlight([
      { trackId: 'crash.mp3', sizeBytes: 1000, mtimeMs: 1, solo: true },
    ]);
    await scanner.requestScan();
    expect(tags.reads).toEqual(['fine.mp3']);
    expect(await ids(store)).toEqual(['fine.mp3']);
    // Still skipped on later scans, until the file changes.
    await scanner.requestScan();
    expect(tags.reads).toEqual(['fine.mp3']);
    fs.touch('crash.mp3', 2000, 5);
    await scanner.requestScan();
    expect(await ids(store)).toEqual(['crash.mp3', 'fine.mp3']);
    expect(await store.loadQuarantine()).toEqual([]);
  });

  it('reads suspects from a concurrent batch one at a time before quarantining', async () => {
    const { fs, store, tags, scanner } = await setup();
    fs.addFile('s1.mp3').addFile('s2.mp3');
    await store.markInFlight([
      { trackId: 's1.mp3', sizeBytes: 1000, mtimeMs: 1, solo: false },
      { trackId: 's2.mp3', sizeBytes: 1000, mtimeMs: 1, solo: false },
    ]);
    await scanner.requestScan();
    expect(await ids(store)).toEqual(['s1.mp3', 's2.mp3']);
    expect(await store.loadQuarantine()).toEqual([]);
    expect(await store.loadInFlight()).toEqual([]);
    expect(tags.reads).toHaveLength(2);
  });
});

describe('scan: deleted, renamed and returning files (E02-REQ-16, 17, 18)', () => {
  it('removes a deleted song from library, favourites and recents', async () => {
    const { fs, store, driver, scanner } = await setup();
    fs.addFile('a.mp3').addFile('b.mp3');
    await scanner.requestScan();
    await driver.execute(
      'INSERT INTO favourites (track_id, added_at) VALUES (?, 1)',
      ['a.mp3'],
    );
    await driver.execute(
      'INSERT INTO recents (track_id, played_at) VALUES (?, 1)',
      ['a.mp3'],
    );
    fs.remove('a.mp3');
    const result = await scanner.requestScan();
    expect(result).toMatchObject({ removed: 1 });
    expect(await ids(store)).toEqual(['b.mp3']);
    expect(await driver.execute('SELECT * FROM favourites')).toEqual([]);
    expect(await driver.execute('SELECT * FROM recents')).toEqual([]);
  });

  it('treats a rename as one removed and one added song', async () => {
    const { fs, store, scanner } = await setup();
    fs.addFile('old.mp3');
    await scanner.requestScan();
    fs.rename('old.mp3', 'Folder/new.mp3');
    const result = await scanner.requestScan();
    expect(result).toMatchObject({ added: 1, removed: 1 });
    expect(await ids(store)).toEqual(['Folder/new.mp3']);
  });

  it('plays a returned file again and keeps its playlist entry', async () => {
    const { fs, store, driver, scanner } = await setup();
    fs.addFile('a.mp3');
    await scanner.requestScan();
    await driver.execute("INSERT INTO playlists (id, name) VALUES (1, 'P')");
    await driver.execute(
      "INSERT INTO playlist_items (playlist_id, track_id, position) VALUES (1, 'a.mp3', 0)",
    );
    fs.remove('a.mp3');
    await scanner.requestScan();
    expect(await store.countTracks()).toBe(0);
    fs.addFile('a.mp3');
    await scanner.requestScan();
    const rows = await driver.execute(
      'SELECT p.track_id FROM playlist_items p JOIN tracks t ON t.track_key = lower(p.track_id)',
    );
    expect(rows).toHaveLength(1);
  });
});

describe('scan: review fixes', () => {
  it('does not count a failed scan as completed', async () => {
    const { fs, scanner } = await setup();
    fs.failing.add('');
    await scanner.requestScan();
    expect(scanner.getState()).toMatchObject({ hasCompleted: false });
    expect(scanner.getState().error).toBeTruthy();
    fs.failing.clear();
    await scanner.requestScan();
    expect(scanner.getState()).toMatchObject({
      hasCompleted: true,
      error: null,
    });
  });

  it('runs one follow-up for a request made as the scan goes idle', async () => {
    const { fs, scanner } = await setup();
    fs.addFile('a.mp3');
    let lists = 0;
    const original = fs.listDirectory.bind(fs);
    fs.listDirectory = async (p: string) => {
      lists += 1;
      return original(p);
    };
    let asked = false;
    scanner.subscribe(s => {
      if (s.phase === 'idle' && !asked) {
        asked = true;
        scanner.requestScan();
      }
    });
    await scanner.requestScan();
    await new Promise(r => setImmediate(r));
    expect(lists).toBe(2);
    expect(scanner.getState().phase).toBe('idle');
  });

  it('shows progress from a timer while no file has been read yet', async () => {
    const { fs, timers, scanner } = await setup();
    fs.addFile('a.mp3');
    let release!: () => void;
    const gate = new Promise<void>(r => (release = r));
    const original = fs.listDirectory.bind(fs);
    fs.listDirectory = async (p: string) => {
      await gate;
      return original(p);
    };
    const run = scanner.requestScan();
    expect(scanner.getState().showProgress).toBe(false);
    timers[0]();
    expect(scanner.getState().showProgress).toBe(true);
    release();
    await run;
    expect(timers).toHaveLength(1 - 1 + timers.length); // timer cancelled when the scan ended
    expect(timers).toEqual([]);
  });

  it('flags "no supported music" only when no supported file exists or was skipped', async () => {
    const only = await setup();
    only.fs.addFile('a.ogg');
    await only.scanner.requestScan();
    expect(only.scanner.getState().unsupportedFormats).toEqual(['OGG']);

    const mixed = await setup();
    mixed.fs.addFile('a.ogg').addFile('bad.mp3');
    mixed.tags.damage('bad.mp3');
    await mixed.scanner.requestScan();
    expect(mixed.scanner.getState().unsupportedFormats).toEqual([]);

    const cloud = await setup();
    cloud.fs.addFile('a.ogg').addFile('c.mp3', { notDownloaded: true });
    await cloud.scanner.requestScan();
    expect(cloud.scanner.getState().unsupportedFormats).toEqual([]);
  });
});

describe('scan: iOS Inbox (story 2.2)', () => {
  it('skips only the top-level Inbox folder', async () => {
    const { fs, store, scanner } = await setup();
    fs.addFile('Inbox/received.mp3')
      .addFile('Music/Inbox/mine.mp3')
      .addFile('a.mp3');
    await scanner.requestScan();
    expect(await ids(store)).toEqual(['Music/Inbox/mine.mp3', 'a.mp3']);
  });
});

describe('scan: album fields for Albums and Artists (E03-REQ-26 to 31)', () => {
  it('keeps album artist, track, disc and year in the song list', async () => {
    const { fs, store, tags, scanner } = await setup();
    fs.addFile('a.mp3');
    tags.tags.set(
      'a.mp3',
      tagsOf({
        albumArtist: 'Group',
        trackNo: 3,
        discNo: 2,
        year: 1999,
      }),
    );
    await scanner.requestScan();
    expect((await store.listSongs())[0]).toMatchObject({
      albumArtist: 'Group',
      trackNo: 3,
      discNo: 2,
      year: 1999,
    });
  });

  it('reads files again once after the 0005 upgrade, so old libraries gain the new fields', async () => {
    const { driver, fs, store, tags, scanner } = await setup();
    fs.addFile('a.mp3');
    await scanner.requestScan();
    await driver.execute('UPDATE tracks SET mtime_ms = -1');
    tags.reads.length = 0;
    await scanner.requestScan();
    expect(tags.reads).toEqual(['a.mp3']);
    expect((await store.listKnownTracks())[0].mtimeMs).toBe(1);
  });
});
