import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { SqliteRepositories } from '../src/adapters/db/SqliteRepositories';
import { MIGRATIONS, runMigrations } from '../src/db/migrate';
import type {
  LibrarySong,
  TrackUpsert,
} from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import { PlaylistService } from '../src/domain/services/PlaylistService';
import {
  bulkMessage,
  cleanPlaylistName,
  detailSummary,
  sortPlaylists,
} from '../src/domain/services/playlists';
import { NodeSqliteDriver } from '../test-utils/NodeSqliteDriver';

const row = (id: string, over: Partial<TrackUpsert> = {}): TrackUpsert => ({
  trackId: id,
  sizeBytes: 100,
  mtimeMs: 1,
  title: id.replace(/\.\w+$/, ''),
  artist: 'Artist',
  album: 'Album',
  albumArtist: '',
  trackNo: null,
  discNo: null,
  genre: null,
  durationMs: 60000,
  artPath: null,
  ...over,
});

async function setup(files = ':memory:') {
  const driver = new NodeSqliteDriver(files);
  const repo = new SqliteRepositories(driver);
  await repo.runMigrations();
  const service = new PlaylistService(repo, 'en');
  return { driver, repo, service };
}

type Env = Awaited<ReturnType<typeof setup>>;

/** Library songs as the app holds them (every stored row is present). */
async function library(env: Env): Promise<LibrarySong[]> {
  return env.repo.listSongs();
}
const pick = (songs: LibrarySong[], ...names: string[]) =>
  songs.filter(s => names.includes(s.trackId));
const names = async (env: Env, id: number) =>
  (await env.service.detail(id))!.entries.map(e => e.trackId);

describe('name rules (E05-REQ-04, 05, 06, 23)', () => {
  it('trims, rejects empty and spaces, and cuts to 60 characters', () => {
    expect(cleanPlaylistName('  Road trip ')).toEqual({
      ok: true,
      name: 'Road trip',
    });
    expect(cleanPlaylistName('')).toEqual({ ok: false });
    expect(cleanPlaylistName('   \t ')).toEqual({ ok: false });
    const cut = cleanPlaylistName('x'.repeat(70));
    expect(cut.ok && Array.from(cut.name)).toHaveLength(60);
    // An emoji is one character, never split.
    const emoji = cleanPlaylistName('\u{1F3B5}'.repeat(61));
    expect(emoji.ok && Array.from(emoji.name)).toHaveLength(60);
  });

  it('creates with the trimmed name and the contract toast', async () => {
    const env = await setup();
    const out = await env.service.create('  Road trip ');
    expect(out).toMatchObject({
      ok: true,
      name: 'Road trip',
      message: 'Created \u201CRoad trip\u201D',
    });
    expect((await env.service.list()).map(p => p.name)).toEqual(['Road trip']);
  });

  it('does not create a playlist from an empty or space-only name', async () => {
    const env = await setup();
    expect(await env.service.create('   ')).toEqual({ ok: false });
    expect(await env.service.list()).toEqual([]);
  });

  it('allows duplicate names as two playlists', async () => {
    const env = await setup();
    await env.service.create('Mix');
    await env.service.create('Mix');
    const lists = await env.service.list();
    expect(lists.map(l => l.name)).toEqual(['Mix', 'Mix']);
    expect(lists[0].id).not.toBe(lists[1].id);
  });

  it('renames with the same rules and keeps the songs', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3')]);
    const songs = await library(env);
    const made = await env.service.create('Old', songs);
    if (!made.ok) {
      throw new Error('expected created');
    }
    expect(await env.service.rename(made.id, '   ')).toEqual({ ok: false });
    expect((await env.service.detail(made.id))!.name).toBe('Old');
    expect(await env.service.rename(made.id, '  New name ')).toEqual({
      ok: true,
      name: 'New name',
    });
    const after = (await env.service.detail(made.id))!;
    expect(after.name).toBe('New name');
    expect(after.entries).toHaveLength(1);
  });
});

describe('list (E05-REQ-01, 02, 03)', () => {
  it('sorts A to Z ignoring case and counts only available songs', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3'), row('b.mp3'), row('c.mp3')]);
    const songs = await library(env);
    await env.service.create('zebra', songs);
    const road = await env.service.create('Road trip', songs);
    await env.service.create('apple');
    await env.repo.removeTracks(['b.mp3']);
    const lists = await env.service.list();
    expect(lists.map(l => l.name)).toEqual(['apple', 'Road trip', 'zebra']);
    expect(lists.map(l => l.availableCount)).toEqual([0, 2, 2]);
    expect(lists[1]).toMatchObject({ unavailableCount: 1 });
    expect(road.ok).toBe(true);
  });

  it('lists 500 playlists with counts and the first four covers', async () => {
    const env = await setup();
    await env.repo.upsertTracks(
      ['a', 'b', 'c', 'd', 'e'].map(n =>
        row(`${n}.mp3`, { artPath: `/art/${n}.jpg` }),
      ),
    );
    const songs = await library(env);
    for (let i = 0; i < 500; i++) {
      await env.service.create(`List ${String(i).padStart(3, '0')}`, songs);
    }
    const lists = await env.service.list();
    expect(lists).toHaveLength(500);
    expect(lists[0].name).toBe('List 000');
    expect(lists[499].name).toBe('List 499');
    expect(lists[7].availableCount).toBe(5);
    expect(lists[7].collage).toEqual([
      '/art/a.jpg',
      '/art/b.jpg',
      '/art/c.jpg',
      '/art/d.jpg',
    ]);
  });

  it('sorts an accented name with its base letter, not after Z', () => {
    const mk = (id: number, name: string) => ({
      id,
      name,
      availableCount: 0,
      unavailableCount: 0,
      collage: [],
    });
    expect(
      sortPlaylists(
        [mk(1, 'Zed'), mk(2, '\u00C9t\u00E9'), mk(3, 'Eve')],
        'en',
      ).map(p => p.name),
    ).toEqual(['\u00C9t\u00E9', 'Eve', 'Zed']);
  });
});

describe('adding songs (E05-REQ-07 to 13, 21, 22, 35)', () => {
  it('creates from a song with it added and the "with 1 song" toast', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3')]);
    const out = await env.service.create('Fresh', await library(env));
    expect(out).toMatchObject({
      ok: true,
      message: 'Created \u201CFresh\u201D with 1 song',
    });
    if (out.ok) {
      expect(await names(env, out.id)).toEqual(['a.mp3']);
    }
  });

  it('adds one song, then reports Already in this playlist and changes nothing', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3'), row('b.mp3')]);
    const songs = await library(env);
    const made = await env.service.create('Mix');
    if (!made.ok) {
      throw new Error('expected created');
    }
    const first = await env.service.addToPlaylist(
      made.id,
      pick(songs, 'a.mp3'),
    );
    expect(first).toMatchObject({ added: 1, message: 'Added to Mix' });
    expect(await env.service.holding('a.mp3')).toEqual([made.id]);
    expect(await env.service.holding('b.mp3')).toEqual([]);
    const versionBefore = env.service.getVersion();
    const again = await env.service.addToPlaylist(
      made.id,
      pick(songs, 'a.mp3'),
    );
    expect(again).toMatchObject({
      added: 0,
      message: 'Already in this playlist',
    });
    expect(env.service.getVersion()).toBe(versionBefore);
    expect(await names(env, made.id)).toEqual(['a.mp3']);
  });

  it('treats a path in another case as the same file', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('Song.mp3')]);
    const made = await env.service.create('Mix', await library(env));
    if (!made.ok) {
      throw new Error('expected created');
    }
    const other: LibrarySong = {
      ...(await library(env))[0],
      trackId: 'song.MP3',
    };
    expect((await env.service.addToPlaylist(made.id, [other])).added).toBe(0);
    expect(await names(env, made.id)).toEqual(['Song.mp3']);
  });

  it('never adds an unavailable song', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3')]);
    const [a] = await library(env);
    const made = await env.service.create('Mix');
    if (!made.ok) {
      throw new Error('expected created');
    }
    const out = await env.service.addToPlaylist(made.id, [
      { ...a, available: false },
    ]);
    expect(out.added).toBe(0);
    expect(await names(env, made.id)).toEqual([]);
    const created = await env.service.create('Other', [
      { ...a, available: false },
    ]);
    expect(created).toMatchObject({ message: 'Created \u201COther\u201D' });
  });

  it('adds all: "Added 8, 2 already in playlist", skipping missing songs', async () => {
    const env = await setup();
    const files = Array.from({ length: 11 }, (_, i) => `t${i}.mp3`);
    await env.repo.upsertTracks(files.map(f => row(f)));
    const all = await library(env);
    const made = await env.service.create('Mix', pick(all, 't0.mp3', 't1.mp3'));
    if (!made.ok) {
      throw new Error('expected created');
    }
    const album = all.map(s =>
      s.trackId === 't10.mp3' ? { ...s, available: false } : s,
    );
    const out = await env.service.addToPlaylist(made.id, album);
    expect(out).toMatchObject({
      added: 8,
      already: 2,
      message: 'Added 8, 2 already in playlist',
    });
    expect(await names(env, made.id)).toHaveLength(10);
    expect(bulkMessage(8, 0, 'Mix')).toBe('Added 8 to Mix');
    expect(bulkMessage(0, 3, 'Mix')).toBe('Already in this playlist');
  });

  it('the picker reports "Added N to <playlist>"', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3'), row('b.mp3'), row('c.mp3')]);
    const made = await env.service.create('Mix');
    if (!made.ok) {
      throw new Error('expected created');
    }
    const out = await env.service.addToPlaylist(
      made.id,
      await library(env),
      'picker',
    );
    expect(out.message).toBe('Added 3 to Mix');
  });

  it('keeps two files with identical tags as two entries', async () => {
    const env = await setup();
    await env.repo.upsertTracks([
      row('one/Same.mp3', { title: 'Same' }),
      row('two/Same.mp3', { title: 'Same' }),
    ]);
    const made = await env.service.create('Twins', await library(env));
    if (!made.ok) {
      throw new Error('expected created');
    }
    const detail = (await env.service.detail(made.id))!;
    expect(detail.entries.map(e => e.trackId).sort()).toEqual([
      'one/Same.mp3',
      'two/Same.mp3',
    ]);
    expect(detail.availableCount).toBe(2);
  });
});

describe('detail, counts and playback (E05-REQ-14 to 17, 29, 30)', () => {
  it('keeps a missing file as an unavailable entry outside counts and minutes', async () => {
    const env = await setup();
    await env.repo.upsertTracks([
      row('a.mp3', { durationMs: 120000 }),
      row('b.mp3', { durationMs: 180000 }),
      row('c.mp3', { durationMs: 60000 }),
    ]);
    const made = await env.service.create('Mix', await library(env));
    if (!made.ok) {
      throw new Error('expected created');
    }
    await env.repo.removeTracks(['b.mp3']);
    const detail = (await env.service.detail(made.id))!;
    expect(detail.entries.map(e => [e.trackId, e.available])).toEqual([
      ['a.mp3', true],
      ['b.mp3', false],
      ['c.mp3', true],
    ]);
    expect(detail).toMatchObject({
      availableCount: 2,
      unavailableCount: 1,
      totalMs: 180000,
    });
    expect(detailSummary(detail.availableCount, detail.totalMs)).toBe(
      '2 songs \u00B7 3 min',
    );
    expect(detailSummary(1, 60000)).toBe('1 song \u00B7 1 min');
  });

  it('playing the playlist skips unavailable entries', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3'), row('b.mp3'), row('c.mp3')]);
    const made = await env.service.create('Mix', await library(env));
    if (!made.ok) {
      throw new Error('expected created');
    }
    await env.repo.removeTracks(['b.mp3']);
    const { entries } = (await env.service.detail(made.id))!;
    const np = new NowPlayingStore();
    np.playFrom(entries, 'a.mp3');
    expect(np.getState().queue).toEqual(['a.mp3', 'c.mp3']);
    np.playAll(entries);
    expect(np.getState().queue).toEqual(['a.mp3', 'c.mp3']);
    np.playFrom(entries, 'b.mp3');
    expect(np.getState().currentId).toBe('a.mp3');
  });

  it('reports an all-unavailable playlist with nothing to play', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3')]);
    const made = await env.service.create('Mix', await library(env));
    if (!made.ok) {
      throw new Error('expected created');
    }
    await env.repo.removeTracks(['a.mp3']);
    const detail = (await env.service.detail(made.id))!;
    expect(detail).toMatchObject({ availableCount: 0, unavailableCount: 1 });
    const np = new NowPlayingStore();
    np.playAll(detail.entries);
    expect(np.getState().queue).toEqual([]);
  });

  it('a missing playlist has no detail', async () => {
    const env = await setup();
    expect(await env.service.detail(999)).toBeNull();
  });
});

describe('file changes (E05-REQ-29, 32, 33; INV-4)', () => {
  it('a returning file is playable again at the same path with one entry', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3', { title: 'Alpha' })]);
    const made = await env.service.create('Mix', await library(env));
    if (!made.ok) {
      throw new Error('expected created');
    }
    await env.repo.removeTracks(['a.mp3']);
    expect((await env.service.detail(made.id))!.entries[0].available).toBe(
      false,
    );
    await env.repo.upsertTracks([row('a.mp3', { title: 'Alpha' })]);
    const back = (await env.service.detail(made.id))!;
    expect(back.entries).toHaveLength(1);
    expect(back.entries[0]).toMatchObject({ available: true, title: 'Alpha' });
    // Adding it again changes nothing: still one entry.
    expect(
      (await env.service.addToPlaylist(made.id, await library(env))).added,
    ).toBe(0);
  });

  it('a renamed or moved file leaves the old entry Unavailable and unlinked', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3')]);
    const made = await env.service.create('Mix', await library(env));
    if (!made.ok) {
      throw new Error('expected created');
    }
    await env.repo.removeTracks(['a.mp3']);
    await env.repo.upsertTracks([row('moved/a.mp3')]);
    const detail = (await env.service.detail(made.id))!;
    expect(detail.entries.map(e => [e.trackId, e.available])).toEqual([
      ['a.mp3', false],
    ]);
  });

  it('a file in two playlists and the queue shows Unavailable in both and is skipped', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3'), row('b.mp3')]);
    const songs = await library(env);
    const one = await env.service.create('One', songs);
    const two = await env.service.create('Two', songs);
    if (!one.ok || !two.ok) {
      throw new Error('expected created');
    }
    const np = new NowPlayingStore();
    np.playAll(songs);
    await env.repo.removeTracks(['a.mp3']);
    for (const id of [one.id, two.id]) {
      const d = (await env.service.detail(id))!;
      expect(d.entries[0]).toMatchObject({
        trackId: 'a.mp3',
        available: false,
      });
      expect(d.availableCount).toBe(1);
    }
    np.prune(await library(env));
    expect(np.getState().queue).toEqual(['b.mp3']);
  });
});

describe('remove, reorder, delete (E05-REQ-18, 19, 24, 26, 27)', () => {
  async function three() {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3'), row('b.mp3'), row('c.mp3')]);
    const made = await env.service.create('Mix', await library(env));
    if (!made.ok) {
      throw new Error('expected created');
    }
    return { env, id: made.id };
  }

  it('remove drops the entry only here and keeps the file and the order', async () => {
    const { env, id } = await three();
    await env.service.removeSong(id, 'b.mp3');
    expect(await names(env, id)).toEqual(['a.mp3', 'c.mp3']);
    expect((await env.repo.listSongs()).map(s => s.trackId)).toContain('b.mp3');
    // The next add lands after the last entry, not on a stale position.
    await env.service.addToPlaylist(id, pick(await library(env), 'b.mp3'));
    expect(await names(env, id)).toEqual(['a.mp3', 'c.mp3', 'b.mp3']);
    const positions = await env.driver.execute(
      'SELECT position FROM playlist_items WHERE playlist_id = ? ORDER BY position',
      [id],
    );
    expect(positions.map(p => p.position)).toEqual([0, 1, 2]);
  });

  it('moves an entry in both directions and saves at once', async () => {
    const { env, id } = await three();
    await env.service.move(id, 0, 2);
    expect(await names(env, id)).toEqual(['b.mp3', 'c.mp3', 'a.mp3']);
    await env.service.move(id, 2, 0);
    expect(await names(env, id)).toEqual(['a.mp3', 'b.mp3', 'c.mp3']);
    await env.service.move(id, 1, 0);
    expect(await names(env, id)).toEqual(['b.mp3', 'a.mp3', 'c.mp3']);
    await env.service.move(id, 1, 1);
    await env.service.move(id, 0, 9);
    await env.service.move(id, -1, 1);
    expect(await names(env, id)).toEqual(['b.mp3', 'a.mp3', 'c.mp3']);
  });

  it('keeps the new order after a restart on a file database', async () => {
    const file = path.join(
      fs.mkdtempSync(path.join(os.tmpdir(), 'sangeet-pl-')),
      'test.db',
    );
    const first = await setup(file);
    await first.repo.upsertTracks([row('a.mp3'), row('b.mp3'), row('c.mp3')]);
    const made = await first.service.create('Mix', await library(first));
    if (!made.ok) {
      throw new Error('expected created');
    }
    await first.service.move(made.id, 0, 2);
    await first.driver.close();
    const second = await setup(file);
    expect((await second.service.list()).map(l => l.name)).toEqual(['Mix']);
    expect(await names(second, made.id)).toEqual(['b.mp3', 'c.mp3', 'a.mp3']);
  });

  it('reorder, remove and delete leave the playing queue unchanged', async () => {
    const { env, id } = await three();
    const np = new NowPlayingStore();
    const { entries } = (await env.service.detail(id))!;
    np.playFrom(entries, 'a.mp3');
    const queue = np.getState().queue;
    await env.service.move(id, 0, 2);
    await env.service.removeSong(id, 'c.mp3');
    expect(np.getState().queue).toEqual(queue);
    await env.service.delete(id);
    expect(np.getState()).toMatchObject({
      queue,
      currentId: 'a.mp3',
      playing: true,
    });
  });

  it('delete removes the playlist and its items but not the songs', async () => {
    const { env, id } = await three();
    await env.service.delete(id);
    expect(await env.service.list()).toEqual([]);
    expect(await env.service.detail(id)).toBeNull();
    const left = await env.driver.execute(
      'SELECT COUNT(*) AS n FROM playlist_items',
    );
    expect(left[0].n).toBe(0);
    expect(await env.repo.countTracks()).toBe(3);
  });

  it('notifies subscribers on each change', async () => {
    const { env, id } = await three();
    const seen = jest.fn();
    const off = env.service.subscribe(seen);
    await env.service.move(id, 0, 1);
    await env.service.rename(id, 'Renamed');
    await env.service.removeSong(id, 'a.mp3');
    await env.service.delete(id);
    expect(seen).toHaveBeenCalledTimes(4);
    off();
    await env.service.create('Later');
    expect(seen).toHaveBeenCalledTimes(4);
  });
});

describe('large playlist (E05-REQ-36)', () => {
  it('holds 5,000 songs, accepts more, and keeps order', async () => {
    const env = await setup();
    const files = Array.from(
      { length: 5100 },
      (_, i) => `s/${String(i).padStart(4, '0')}.mp3`,
    );
    await env.repo.upsertTracks(files.map(f => row(f)));
    const all = await library(env);
    const made = await env.service.create('Big', all.slice(0, 5000));
    if (!made.ok) {
      throw new Error('expected created');
    }
    const more = await env.service.addToPlaylist(made.id, all);
    expect(more).toMatchObject({ added: 100, already: 5000 });
    const detail = (await env.service.detail(made.id))!;
    expect(detail.entries).toHaveLength(5100);
    expect(detail.availableCount).toBe(5100);
    await env.service.move(made.id, 5099, 0);
    expect((await names(env, made.id))[0]).toBe(detail.entries[5099].trackId);
  });
});

describe('migration 0006 on a populated database (E05-REQ-34)', () => {
  it('adds the track index and keeps playlists, order and items', async () => {
    const driver = new NodeSqliteDriver();
    await runMigrations(driver, MIGRATIONS.slice(0, 5));
    await driver.execute(
      "INSERT INTO tracks (track_id, track_key, title) VALUES ('a.mp3', 'a.mp3', 'A'), ('b.mp3', 'b.mp3', 'B')",
    );
    await driver.execute(
      "INSERT INTO playlists (id, name, created_at) VALUES (1, 'Old list', 5)",
    );
    await driver.execute(
      "INSERT INTO playlist_items (playlist_id, track_id, position) VALUES (1, 'b.mp3', 0), (1, 'gone.mp3', 1), (1, 'a.mp3', 2)",
    );
    expect(await runMigrations(driver)).toEqual({
      fromVersion: 5,
      toVersion: MIGRATIONS.length,
    });
    const index = await driver.execute(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_playlist_items_track'",
    );
    expect(index).toHaveLength(1);
    const service = new PlaylistService(new SqliteRepositories(driver), 'en');
    const detail = (await service.detail(1))!;
    expect(detail.name).toBe('Old list');
    expect(detail.entries.map(e => [e.trackId, e.available])).toEqual([
      ['b.mp3', true],
      ['gone.mp3', false],
      ['a.mp3', true],
    ]);
    expect(await service.holding('a.mp3')).toEqual([1]);
  });
});

describe('review fixes', () => {
  it('joins a non-ASCII case variant as one playable entry (E05-REQ-32, 33)', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('\u00E9.mp3')]);
    const made = await env.service.create('Mix', await library(env));
    if (!made.ok) {
      throw new Error('expected created');
    }
    await env.repo.removeTracks(['\u00E9.mp3']);
    expect((await env.service.detail(made.id))!.entries[0].available).toBe(
      false,
    );
    // The file returns with a different case: same file, one playable entry.
    await env.repo.upsertTracks([row('\u00C9.mp3')]);
    const back = (await env.service.detail(made.id))!;
    expect(back.entries).toHaveLength(1);
    expect(back.entries[0]).toMatchObject({
      available: true,
      trackId: '\u00C9.mp3',
    });
    expect((await env.service.list())[0]).toMatchObject({
      availableCount: 1,
      unavailableCount: 0,
    });
    expect(
      (await env.service.addToPlaylist(made.id, await library(env))).added,
    ).toBe(0);
    expect(await env.service.holding('\u00C9.mp3')).toEqual([made.id]);
    await env.service.removeSong(made.id, '\u00C9.mp3');
    expect((await env.service.detail(made.id))!.entries).toHaveLength(0);
  });

  it('migration 0007 backfills the folded key on a populated version 6 database', async () => {
    const driver = new NodeSqliteDriver();
    await runMigrations(driver, MIGRATIONS.slice(0, 6));
    await driver.execute(
      "INSERT INTO tracks (track_id, track_key, title) VALUES ('\u00C9.mp3', '\u00E9.mp3', 'E')",
    );
    await driver.execute("INSERT INTO playlists (id, name) VALUES (1, 'Old')");
    await driver.execute(
      "INSERT INTO playlist_items (playlist_id, track_id, position) VALUES (1, '\u00E9.mp3', 0), (1, 'gone.mp3', 1)",
    );
    expect(await runMigrations(driver)).toEqual({
      fromVersion: 6,
      toVersion: MIGRATIONS.length,
    });
    const keys = await driver.execute(
      'SELECT track_key FROM playlist_items ORDER BY position',
    );
    expect(keys.map(k => k.track_key)).toEqual(['\u00E9.mp3', 'gone.mp3']);
    const detail = (await new PlaylistService(
      new SqliteRepositories(driver),
      'en',
    ).detail(1))!;
    expect(detail.entries.map(e => [e.trackId, e.available])).toEqual([
      ['\u00C9.mp3', true],
      ['gone.mp3', false],
    ]);
  });

  it('adding to a playlist deleted meanwhile gives a clear message and stores nothing', async () => {
    const env = await setup();
    await env.repo.upsertTracks([row('a.mp3')]);
    const made = await env.service.create('Mix');
    if (!made.ok) {
      throw new Error('expected created');
    }
    await env.service.delete(made.id);
    const out = await env.service.addToPlaylist(made.id, await library(env));
    expect(out).toMatchObject({
      added: 0,
      message: 'This playlist no longer exists',
    });
    const left = await env.driver.execute(
      'SELECT COUNT(*) AS n FROM playlist_items',
    );
    expect(left[0].n).toBe(0);
  });
});
