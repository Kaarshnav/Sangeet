import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { SqliteRepositories } from '../src/adapters/db/SqliteRepositories';
import {
  integrityCheck,
  MIGRATIONS,
  readVersion,
  runMigrations,
  type Migration,
} from '../src/db/migrate';
import { DbCorrupt, MigrationFailed } from '../src/domain/errors';
import { NodeSqliteDriver } from '../test-utils/NodeSqliteDriver';

const tmpFile = () =>
  path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sangeet-')), 'test.db');

async function tableNames(db: NodeSqliteDriver): Promise<string[]> {
  const rows = await db.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
  );
  return rows.map(r => String(r.name));
}

describe('migration 0005 album fields (E03-REQ-26 to 29)', () => {
  it('adds the columns to a populated version 4 database and forces one re-read', async () => {
    const db = new NodeSqliteDriver();
    await runMigrations(db, MIGRATIONS.slice(0, 4));
    await db.execute(
      "INSERT INTO tracks (track_id, track_key, title, mtime_ms) VALUES ('a.mp3', 'a.mp3', 'A', 123)",
    );
    expect(await runMigrations(db)).toEqual({
      fromVersion: 4,
      toVersion: MIGRATIONS.length,
    });
    const cols = (await db.execute('PRAGMA table_info(tracks)')).map(c =>
      String(c.name),
    );
    expect(cols).toEqual(
      expect.arrayContaining(['album_artist', 'release_year']),
    );
    const [row] = await db.execute(
      'SELECT album_artist, release_year, mtime_ms FROM tracks',
    );
    expect(row).toEqual({ album_artist: '', release_year: null, mtime_ms: -1 });
  });
});

describe('migration 0003 scan guard (INV-5)', () => {
  it('upgrades a version 2 database and adds the guard tables', async () => {
    const db = new NodeSqliteDriver();
    await runMigrations(db, MIGRATIONS.slice(0, 2));
    await db.execute(
      "INSERT INTO tracks (track_id, track_key, title) VALUES ('a.mp3', 'a.mp3', 'A')",
    );
    expect(await runMigrations(db)).toEqual({
      fromVersion: 2,
      toVersion: MIGRATIONS.length,
    });
    const names = await tableNames(db);
    expect(names).toEqual(
      expect.arrayContaining(['scan_inflight', 'scan_quarantine']),
    );
    expect(await db.execute('SELECT track_id FROM tracks')).toHaveLength(1);
  });
});

describe('migrations (NFR-06, AD-9)', () => {
  it('creates the initial schema and sets user_version', async () => {
    const db = new NodeSqliteDriver();
    const result = await runMigrations(db);
    expect(result).toEqual({ fromVersion: 0, toVersion: MIGRATIONS.length });
    expect(await readVersion(db)).toBe(MIGRATIONS.length);
    expect(await tableNames(db)).toEqual(
      expect.arrayContaining([
        'albums',
        'artists',
        'favourites',
        'playlist_items',
        'playlists',
        'recents',
        'session_snapshot',
        'tracks',
      ]),
    );
  });

  it('is idempotent when already up to date', async () => {
    const db = new NodeSqliteDriver();
    await runMigrations(db);
    const again = await runMigrations(db);
    expect(again.fromVersion).toBe(again.toVersion);
  });

  it('migrates N to N+1 keeping data', async () => {
    const db = new NodeSqliteDriver();
    await runMigrations(db);
    await db.execute(
      "INSERT INTO tracks (track_id, title) VALUES ('a.mp3', 'A')",
    );
    const v2: Migration = {
      version: MIGRATIONS.length + 1,
      name: 'add_year',
      async up(tx) {
        await tx.execute('ALTER TABLE tracks ADD COLUMN year INTEGER');
      },
    };
    const result = await runMigrations(db, [...MIGRATIONS, v2]);
    expect(result).toEqual({
      fromVersion: MIGRATIONS.length,
      toVersion: MIGRATIONS.length + 1,
    });
    const rows = await db.execute('SELECT track_id, year FROM tracks');
    expect(rows).toEqual([{ track_id: 'a.mp3', year: null }]);
  });

  it('rolls back a failing migration and keeps prior data and version', async () => {
    const db = new NodeSqliteDriver();
    await runMigrations(db);
    await db.execute(
      "INSERT INTO tracks (track_id, title) VALUES ('a.mp3', 'A')",
    );
    const bad: Migration = {
      version: MIGRATIONS.length + 1,
      name: 'bad',
      async up(tx) {
        await tx.execute('ALTER TABLE tracks ADD COLUMN year INTEGER');
        await tx.execute('THIS IS NOT SQL');
      },
    };
    await expect(
      runMigrations(db, [...MIGRATIONS, bad]),
    ).rejects.toBeInstanceOf(MigrationFailed);
    expect(await readVersion(db)).toBe(MIGRATIONS.length);
    const cols = await db.execute('PRAGMA table_info(tracks)');
    expect(cols.map(c => c.name)).not.toContain('year');
    expect(await db.execute('SELECT track_id FROM tracks')).toHaveLength(1);
  });

  it('throws on a non-integer user_version instead of treating it as 0', async () => {
    const odd = { execute: async () => [{ user_version: 'abc' }] };
    await expect(readVersion(odd)).rejects.toBeInstanceOf(DbCorrupt);
    await expect(
      readVersion({ execute: async () => [{ user_version: 1.5 }] }),
    ).rejects.toBeInstanceOf(DbCorrupt);
  });

  it('refuses a database from a newer app version', async () => {
    const db = new NodeSqliteDriver();
    await runMigrations(db);
    await db.execute('PRAGMA user_version = 99');
    await expect(runMigrations(db)).rejects.toBeInstanceOf(DbCorrupt);
  });
});

describe('repositories (NFR-05, NFR-06, INV-2)', () => {
  it('treats Song.mp3 and song.mp3 as one row', async () => {
    const repos = new SqliteRepositories(new NodeSqliteDriver());
    await repos.runMigrations();
    expect(
      await repos.insertTrack({
        trackId: 'Song.mp3',
        title: 'S',
        sizeBytes: 1,
        mtimeMs: 1,
      }),
    ).toBe('inserted');
    expect(
      await repos.insertTrack({
        trackId: 'song.mp3',
        title: 'S',
        sizeBytes: 1,
        mtimeMs: 1,
      }),
    ).toBe('duplicate');
    expect(await repos.trackIds()).toEqual(['Song.mp3']);
  });

  it('stores NFC and rejects the NFD twin of the same name', async () => {
    const repos = new SqliteRepositories(new NodeSqliteDriver());
    await repos.runMigrations();
    const nfc = 'Caf\u00e9.mp3';
    const nfd = 'Cafe\u0301.mp3';
    await repos.insertTrack({
      trackId: nfd,
      title: 'x',
      sizeBytes: 1,
      mtimeMs: 1,
    });
    expect(await repos.trackIds()).toEqual([nfc]);
    expect(
      await repos.insertTrack({
        trackId: nfc,
        title: 'x',
        sizeBytes: 1,
        mtimeMs: 1,
      }),
    ).toBe('duplicate');
  });

  it('keeps rows after a restart (reopen the same file)', async () => {
    const file = tmpFile();
    const first = new SqliteRepositories(new NodeSqliteDriver(file));
    await first.runMigrations();
    await first.insertTrack({
      trackId: 'Rock/a.mp3',
      title: 'a',
      sizeBytes: 1,
      mtimeMs: 1,
    });
    const second = new SqliteRepositories(new NodeSqliteDriver(file));
    await second.runMigrations();
    expect(await second.trackIds()).toEqual(['Rock/a.mp3']);
    await second.integrityCheck();
  });

  it('rolls back an aborted multi-row write', async () => {
    const repos = new SqliteRepositories(new NodeSqliteDriver());
    await repos.runMigrations();
    await expect(
      repos.transaction(async tx => {
        await tx.execute(
          "INSERT INTO tracks (track_id, title) VALUES ('a.mp3', 'A')",
        );
        await tx.execute(
          "INSERT INTO tracks (track_id, title) VALUES ('b.mp3', 'B')",
        );
        throw new Error('crash mid-write');
      }),
    ).rejects.toThrow('crash mid-write');
    expect(await repos.trackIds()).toEqual([]);
  });

  it('keeps playlist items with no FK and cascades favourites (AD-6)', async () => {
    const db = new NodeSqliteDriver();
    const repos = new SqliteRepositories(db);
    await repos.runMigrations();
    await repos.insertTrack({
      trackId: 'a.mp3',
      title: 'A',
      sizeBytes: 1,
      mtimeMs: 1,
    });
    await db.execute("INSERT INTO playlists (id, name) VALUES (1, 'P')");
    await db.execute(
      "INSERT INTO playlist_items (playlist_id, track_id, position) VALUES (1, 'a.mp3', 0)",
    );
    await db.execute("INSERT INTO favourites (track_id) VALUES ('a.mp3')");
    await db.execute("DELETE FROM tracks WHERE track_id = 'a.mp3'");
    expect(await db.execute('SELECT * FROM playlist_items')).toHaveLength(1);
    expect(await db.execute('SELECT * FROM favourites')).toHaveLength(0);
    await expect(
      db.execute(
        "INSERT INTO playlist_items (playlist_id, track_id, position) VALUES (1, 'A.MP3', 1)",
      ),
    ).rejects.toThrow();
  });
});

describe('integrity check (AD-9)', () => {
  it('passes on a healthy database', async () => {
    const db = new NodeSqliteDriver();
    await runMigrations(db);
    await expect(integrityCheck(db)).resolves.toBeUndefined();
  });

  it('reports DbCorrupt when the driver cannot read the file', async () => {
    const broken = {
      execute: async () => {
        throw new Error('file is not a database');
      },
    };
    await expect(integrityCheck(broken)).rejects.toBeInstanceOf(DbCorrupt);
  });

  it('reports DbCorrupt when the check returns problems', async () => {
    const bad = {
      execute: async () => [{ integrity_check: 'row 3 missing from index' }],
    };
    await expect(integrityCheck(bad)).rejects.toBeInstanceOf(DbCorrupt);
  });
});

describe('migration 0002 track_key (E01-REQ-23)', () => {
  it('backfills existing rows and keeps the first of folded duplicates', async () => {
    const db = new NodeSqliteDriver();
    await runMigrations(db, MIGRATIONS.slice(0, 1));
    for (const id of ['Ärger.mp3', 'ärger.mp3', 'Other.mp3']) {
      await db.execute('INSERT INTO tracks (track_id, title) VALUES (?, ?)', [
        id,
        'T',
      ]);
    }
    const result = await runMigrations(db);
    expect(result).toEqual({ fromVersion: 1, toVersion: MIGRATIONS.length });
    const rows = await db.execute(
      'SELECT track_id, track_key FROM tracks ORDER BY rowid',
    );
    expect(rows).toEqual([
      { track_id: 'Ärger.mp3', track_key: 'ärger.mp3' },
      { track_id: 'Other.mp3', track_key: 'other.mp3' },
    ]);
  });

  it('treats a case-only non-ASCII rename as one row', async () => {
    const repos = new SqliteRepositories(new NodeSqliteDriver());
    await repos.runMigrations();
    const t = (trackId: string) => ({
      trackId,
      title: 'T',
      sizeBytes: 1,
      mtimeMs: 1,
    });
    expect(await repos.insertTrack(t('Ärger.mp3'))).toBe('inserted');
    expect(await repos.insertTrack(t('ärger.mp3'))).toBe('duplicate');
    expect(await repos.trackIds()).toEqual(['Ärger.mp3']);
  });
});
