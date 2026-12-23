import type { Migration } from '../migrate';

/**
 * Initial schema.
 *
 * - tracks.track_id is the NFC relative path (AD-5). The primary key uses
 *   COLLATE NOCASE so `Song.mp3` and `song.mp3` are one row (INV-2). NOCASE
 *   folds ASCII only; iOS file names differing in non-ASCII case are rare and
 *   covered by [Verify] on device.
 * - playlist_items.track_id has NO foreign key to tracks (AD-6), so a missing
 *   file shows as "Unavailable" via a left join and a returning file matches.
 * - favourites and recents reference tracks and cascade on delete (AD-6).
 * - session_snapshot is a single-row table (AD-10).
 */
const statements: string[] = [
  `CREATE TABLE artists (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE
  )`,
  `CREATE TABLE albums (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL COLLATE NOCASE,
    album_artist TEXT NOT NULL COLLATE NOCASE DEFAULT '',
    UNIQUE (title, album_artist)
  )`,
  `CREATE TABLE tracks (
    track_id TEXT NOT NULL PRIMARY KEY COLLATE NOCASE,
    title TEXT NOT NULL,
    artist_id INTEGER REFERENCES artists(id),
    album_id INTEGER REFERENCES albums(id),
    track_no INTEGER,
    disc_no INTEGER,
    genre TEXT,
    duration_ms INTEGER,
    art_path TEXT,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    mtime_ms INTEGER NOT NULL DEFAULT 0,
    added_at INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX idx_tracks_album ON tracks(album_id)`,
  `CREATE INDEX idx_tracks_artist ON tracks(artist_id)`,
  `CREATE TABLE playlists (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE playlist_items (
    playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    track_id TEXT NOT NULL COLLATE NOCASE,
    position INTEGER NOT NULL,
    PRIMARY KEY (playlist_id, track_id)
  )`,
  `CREATE INDEX idx_playlist_items_order ON playlist_items(playlist_id, position)`,
  `CREATE TABLE favourites (
    track_id TEXT NOT NULL PRIMARY KEY COLLATE NOCASE
      REFERENCES tracks(track_id) ON DELETE CASCADE,
    added_at INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE recents (
    id INTEGER PRIMARY KEY,
    track_id TEXT NOT NULL COLLATE NOCASE
      REFERENCES tracks(track_id) ON DELETE CASCADE,
    played_at INTEGER NOT NULL
  )`,
  `CREATE INDEX idx_recents_played ON recents(played_at)`,
  `CREATE TABLE session_snapshot (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    payload TEXT NOT NULL,
    saved_at INTEGER NOT NULL
  )`,
];

export const migration0001: Migration = {
  version: 1,
  name: 'init',
  async up(tx) {
    for (const sql of statements) {
      await tx.execute(sql);
    }
  },
};
