import { integrityCheck, readVersion, runMigrations } from '../../db/migrate';
import type {
  InsertOutcome,
  Repositories,
  TrackInsert,
} from '../../domain/ports/Repositories';
import type {
  InFlightRead,
  KnownTrack,
  LibrarySong,
  LibraryStore,
  TrackUpsert,
} from '../../domain/ports/LibraryStore';
import type {
  PlaylistEntry,
  PlaylistRecord,
  PlaylistStore,
  PlaylistSummary,
} from '../../domain/ports/PlaylistStore';
import type { SessionStore } from '../../domain/ports/SessionStore';
import type { SqlDriver, SqlExecutor } from '../../domain/ports/SqlDriver';
import { PlaylistGone } from '../../domain/errors';
import { foldTrackKey, normalizeRelativePath } from '../../domain/paths';

/** Driver-agnostic Repositories; the op-sqlite driver is injected at the edge. */
export class SqliteRepositories
  implements Repositories, LibraryStore, SessionStore, PlaylistStore
{
  constructor(private readonly driver: SqlDriver) {}

  runMigrations() {
    return runMigrations(this.driver);
  }

  transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    return this.driver.transaction(fn);
  }

  integrityCheck() {
    return integrityCheck(this.driver);
  }

  schemaVersion() {
    return readVersion(this.driver);
  }

  async insertTrack(track: TrackInsert): Promise<InsertOutcome> {
    const trackId = normalizeRelativePath(track.trackId);
    // Duplicates are rejected by the primary key (ASCII case, NFC) and by the
    // unique Unicode-folded track_key (non-ASCII case). First spelling wins.
    const rows = await this.driver.execute(
      `INSERT INTO tracks (track_id, track_key, title, size_bytes, mtime_ms, added_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING
       RETURNING track_id`,
      [
        trackId,
        foldTrackKey(trackId),
        track.title,
        track.sizeBytes,
        track.mtimeMs,
        Date.now(),
      ],
    );
    return rows.length === 1 ? 'inserted' : 'duplicate';
  }

  async trackIds(): Promise<string[]> {
    const rows = await this.driver.execute(
      'SELECT track_id FROM tracks ORDER BY track_id',
    );
    return rows.map(r => String(r.track_id));
  }

  async listKnownTracks(): Promise<KnownTrack[]> {
    const rows = await this.driver.execute(
      'SELECT track_id, size_bytes, mtime_ms FROM tracks',
    );
    return rows.map(toKnown);
  }

  async upsertTracks(tracks: TrackUpsert[]): Promise<void> {
    if (tracks.length === 0) {
      return;
    }
    await this.driver.transaction(async tx => {
      for (const t of tracks) {
        const trackId = normalizeRelativePath(t.trackId);
        const artistId = await idFor(
          tx,
          'INSERT INTO artists (name) VALUES (?) ON CONFLICT(name) DO UPDATE SET name = name RETURNING id',
          [t.artist],
        );
        const albumId = await idFor(
          tx,
          `INSERT INTO albums (title, album_artist) VALUES (?, ?)
           ON CONFLICT(title, album_artist) DO UPDATE SET title = title RETURNING id`,
          [t.album, t.albumArtist || t.artist],
        );
        await tx.execute(
          `INSERT INTO tracks (track_id, track_key, title, artist_id, album_id, track_no,
             disc_no, genre, duration_ms, art_path, size_bytes, mtime_ms, added_at,
             album_artist, release_year)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(track_key) DO UPDATE SET
             title = excluded.title, artist_id = excluded.artist_id,
             album_id = excluded.album_id, track_no = excluded.track_no,
             disc_no = excluded.disc_no, genre = excluded.genre,
             duration_ms = excluded.duration_ms, art_path = excluded.art_path,
             size_bytes = excluded.size_bytes, mtime_ms = excluded.mtime_ms,
             album_artist = excluded.album_artist, release_year = excluded.release_year`,
          [
            trackId,
            foldTrackKey(trackId),
            t.title,
            artistId,
            albumId,
            t.trackNo,
            t.discNo,
            t.genre,
            t.durationMs,
            t.artPath,
            t.sizeBytes,
            t.mtimeMs,
            Date.now(),
            t.albumArtist,
            t.year ?? null,
          ],
        );
      }
    });
  }

  async removeTracks(trackIds: string[]): Promise<void> {
    if (trackIds.length === 0) {
      return;
    }
    await this.driver.transaction(async tx => {
      for (const id of trackIds) {
        const key = foldTrackKey(id);
        // Explicit deletes so favourites and recents go even if the cascade is off.
        const where = '(SELECT track_id FROM tracks WHERE track_key = ?)';
        await tx.execute(`DELETE FROM favourites WHERE track_id IN ${where}`, [
          key,
        ]);
        await tx.execute(`DELETE FROM recents WHERE track_id IN ${where}`, [
          key,
        ]);
        await tx.execute('DELETE FROM tracks WHERE track_key = ?', [key]);
      }
    });
  }

  async countTracks(): Promise<number> {
    const rows = await this.driver.execute('SELECT COUNT(*) AS n FROM tracks');
    return Number(rows[0]?.n ?? 0);
  }

  async listSongs(): Promise<LibrarySong[]> {
    const rows = await this.driver.execute(
      `SELECT t.track_id, t.title, t.duration_ms, t.art_path,
              t.album_artist, t.track_no, t.disc_no, t.release_year,
              COALESCE(a.name, 'Unknown artist') AS artist,
              COALESCE(al.title, 'Unknown album') AS album
       FROM tracks t
       LEFT JOIN artists a ON a.id = t.artist_id
       LEFT JOIN albums al ON al.id = t.album_id
       ORDER BY t.title COLLATE NOCASE, t.track_id`,
    );
    return rows.map(r => ({
      trackId: String(r.track_id),
      title: String(r.title),
      artist: String(r.artist),
      album: String(r.album),
      durationMs: Number(r.duration_ms ?? 0),
      artPath: r.art_path == null ? null : String(r.art_path),
      albumArtist: String(r.album_artist ?? ''),
      trackNo: r.track_no == null ? null : Number(r.track_no),
      discNo: r.disc_no == null ? null : Number(r.disc_no),
      year: r.release_year == null ? null : Number(r.release_year),
      available: true, // The scan removes missing files, so every stored row is present.
    }));
  }

  async listPlaylists(): Promise<PlaylistSummary[]> {
    const rows = await this.driver.execute(
      `SELECT p.id, p.name, COUNT(t.track_id) AS available, COUNT(pi.track_id) AS total
       FROM playlists p
       LEFT JOIN playlist_items pi ON pi.playlist_id = p.id
       LEFT JOIN tracks t ON t.track_key = pi.track_key
       GROUP BY p.id, p.name`,
    );
    const art = await this.driver.execute(
      `SELECT playlist_id, art_path FROM (
         SELECT pi.playlist_id, t.art_path,
                ROW_NUMBER() OVER (PARTITION BY pi.playlist_id ORDER BY pi.position) AS rn
         FROM playlist_items pi JOIN tracks t ON t.track_key = pi.track_key
       ) WHERE rn <= 4 ORDER BY playlist_id, rn`,
    );
    const collages = new Map<number, (string | null)[]>();
    for (const r of art) {
      const id = Number(r.playlist_id);
      const list = collages.get(id) ?? [];
      list.push(r.art_path == null ? null : String(r.art_path));
      collages.set(id, list);
    }
    return rows.map(r => ({
      id: Number(r.id),
      name: String(r.name),
      availableCount: Number(r.available),
      unavailableCount: Number(r.total) - Number(r.available),
      collage: collages.get(Number(r.id)) ?? [],
    }));
  }

  async getPlaylist(id: number): Promise<PlaylistRecord | null> {
    const rows = await this.driver.execute(
      'SELECT id, name FROM playlists WHERE id = ?',
      [id],
    );
    return rows[0]
      ? { id: Number(rows[0].id), name: String(rows[0].name) }
      : null;
  }

  async createPlaylist(name: string, trackIds: string[]): Promise<number> {
    return this.driver.transaction(async tx => {
      const rows = await tx.execute(
        'INSERT INTO playlists (name, created_at) VALUES (?, ?) RETURNING id',
        [name, Date.now()],
      );
      const id = Number(rows[0].id);
      await appendTracks(tx, id, trackIds);
      return id;
    });
  }

  async renamePlaylist(id: number, name: string): Promise<void> {
    await this.driver.execute('UPDATE playlists SET name = ? WHERE id = ?', [
      name,
      id,
    ]);
  }

  async deletePlaylist(id: number): Promise<void> {
    await this.driver.transaction(async tx => {
      await tx.execute('DELETE FROM playlist_items WHERE playlist_id = ?', [
        id,
      ]);
      await tx.execute('DELETE FROM playlists WHERE id = ?', [id]);
    });
  }

  async listEntries(id: number): Promise<PlaylistEntry[]> {
    // The left join is the whole "Unavailable" feature (AD-6, INV-4).
    const rows = await this.driver.execute(
      `SELECT pi.track_id AS item_id, t.track_id AS found, t.title, t.duration_ms,
              t.art_path, t.album_artist, t.track_no, t.disc_no, t.release_year,
              a.name AS artist, al.title AS album
       FROM playlist_items pi
       LEFT JOIN tracks t ON t.track_key = pi.track_key
       LEFT JOIN artists a ON a.id = t.artist_id
       LEFT JOIN albums al ON al.id = t.album_id
       WHERE pi.playlist_id = ?
       ORDER BY pi.position`,
      [id],
    );
    return rows.map(r =>
      r.found == null
        ? {
            trackId: String(r.item_id),
            title: '',
            artist: '',
            album: '',
            durationMs: 0,
            artPath: null,
            available: false,
          }
        : {
            trackId: String(r.found),
            title: String(r.title),
            artist: String(r.artist ?? 'Unknown artist'),
            album: String(r.album ?? 'Unknown album'),
            durationMs: Number(r.duration_ms ?? 0),
            artPath: r.art_path == null ? null : String(r.art_path),
            albumArtist: String(r.album_artist ?? ''),
            trackNo: r.track_no == null ? null : Number(r.track_no),
            discNo: r.disc_no == null ? null : Number(r.disc_no),
            year: r.release_year == null ? null : Number(r.release_year),
            available: true,
          },
    );
  }

  async addTracks(id: number, trackIds: string[]): Promise<number> {
    return this.driver.transaction(tx => appendTracks(tx, id, trackIds));
  }

  async removeTrack(id: number, trackId: string): Promise<void> {
    await this.driver.transaction(async tx => {
      const id1 = normalizeRelativePath(trackId);
      const at = await tx.execute(
        'SELECT position FROM playlist_items WHERE playlist_id = ? AND track_key = ?',
        [id, foldTrackKey(id1)],
      );
      if (at.length === 0) {
        return;
      }
      await tx.execute(
        'DELETE FROM playlist_items WHERE playlist_id = ? AND track_key = ?',
        [id, foldTrackKey(id1)],
      );
      await tx.execute(
        'UPDATE playlist_items SET position = position - 1 WHERE playlist_id = ? AND position > ?',
        [id, Number(at[0].position)],
      );
    });
  }

  async moveEntry(id: number, from: number, to: number): Promise<void> {
    if (from === to) {
      return;
    }
    await this.driver.transaction(async tx => {
      const n = Number(
        (
          await tx.execute(
            'SELECT COUNT(*) AS n FROM playlist_items WHERE playlist_id = ?',
            [id],
          )
        )[0].n,
      );
      if (from < 0 || to < 0 || from >= n || to >= n) {
        return;
      }
      // Park the moved entry at -1, shift the range between, then drop it in place.
      await tx.execute(
        'UPDATE playlist_items SET position = -1 WHERE playlist_id = ? AND position = ?',
        [id, from],
      );
      if (from < to) {
        await tx.execute(
          'UPDATE playlist_items SET position = position - 1 WHERE playlist_id = ? AND position > ? AND position <= ?',
          [id, from, to],
        );
      } else {
        await tx.execute(
          'UPDATE playlist_items SET position = position + 1 WHERE playlist_id = ? AND position >= ? AND position < ?',
          [id, to, from],
        );
      }
      await tx.execute(
        'UPDATE playlist_items SET position = ? WHERE playlist_id = ? AND position = -1',
        [to, id],
      );
    });
  }

  async playlistsHolding(trackId: string): Promise<number[]> {
    const rows = await this.driver.execute(
      'SELECT playlist_id FROM playlist_items WHERE track_key = ?',
      [foldTrackKey(normalizeRelativePath(trackId))],
    );
    return rows.map(r => Number(r.playlist_id));
  }

  async getSetting(key: string): Promise<string | null> {
    const rows = await this.driver.execute(
      'SELECT value FROM settings WHERE key = ?',
      [key],
    );
    return rows[0]?.value == null ? null : String(rows[0].value);
  }

  async setSetting(key: string, value: string): Promise<void> {
    await this.driver.execute(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, value],
    );
  }

  async loadSession(): Promise<string | null> {
    const rows = await this.driver.execute(
      'SELECT payload FROM session_snapshot WHERE id = 1',
    );
    return rows[0]?.payload == null ? null : String(rows[0].payload);
  }

  async saveSession(payload: string, savedAt: number): Promise<void> {
    await this.driver.execute(
      'INSERT INTO session_snapshot (id, payload, saved_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, saved_at = excluded.saved_at',
      [payload, savedAt],
    );
  }

  async clearSession(): Promise<void> {
    await this.driver.execute('DELETE FROM session_snapshot WHERE id = 1');
  }

  async markInFlight(reads: InFlightRead[]): Promise<void> {
    for (const r of reads) {
      await this.driver.execute(
        `INSERT OR REPLACE INTO scan_inflight (track_id, size_bytes, mtime_ms, solo)
         VALUES (?, ?, ?, ?)`,
        [r.trackId, r.sizeBytes, r.mtimeMs, r.solo ? 1 : 0],
      );
    }
  }

  async clearInFlight(trackIds: string[]): Promise<void> {
    for (const id of trackIds) {
      await this.driver.execute(
        'DELETE FROM scan_inflight WHERE track_id = ?',
        [id],
      );
    }
  }

  async loadInFlight(): Promise<InFlightRead[]> {
    const rows = await this.driver.execute(
      'SELECT track_id, size_bytes, mtime_ms, solo FROM scan_inflight',
    );
    return rows.map(r => ({ ...toKnown(r), solo: Number(r.solo) === 1 }));
  }

  async quarantine(tracks: KnownTrack[]): Promise<void> {
    for (const t of tracks) {
      await this.driver.execute(
        `INSERT OR REPLACE INTO scan_quarantine (track_id, size_bytes, mtime_ms)
         VALUES (?, ?, ?)`,
        [t.trackId, t.sizeBytes, t.mtimeMs],
      );
    }
  }

  async loadQuarantine(): Promise<KnownTrack[]> {
    const rows = await this.driver.execute(
      'SELECT track_id, size_bytes, mtime_ms FROM scan_quarantine',
    );
    return rows.map(toKnown);
  }

  async releaseQuarantine(trackIds: string[]): Promise<void> {
    for (const id of trackIds) {
      await this.driver.execute(
        'DELETE FROM scan_quarantine WHERE track_id = ?',
        [id],
      );
    }
  }
}

function toKnown(r: Record<string, string | number | null>): KnownTrack {
  return {
    trackId: String(r.track_id),
    sizeBytes: Number(r.size_bytes),
    mtimeMs: Number(r.mtime_ms),
  };
}

async function idFor(
  tx: SqlExecutor,
  sql: string,
  params: string[],
): Promise<number> {
  const rows = await tx.execute(sql, params);
  return Number(rows[0].id);
}

const INSERT_CHUNK = 200;

/** Appends the ids not already in the playlist, in order; returns how many were added. */
async function appendTracks(
  tx: SqlExecutor,
  playlistId: number,
  trackIds: string[],
): Promise<number> {
  const exists = await tx.execute('SELECT 1 AS ok FROM playlists WHERE id = ?', [
    playlistId,
  ]);
  if (exists.length === 0) {
    throw new PlaylistGone(playlistId);
  }
  const held = new Set(
    (
      await tx.execute(
        'SELECT track_id FROM playlist_items WHERE playlist_id = ?',
        [playlistId],
      )
    ).map(r => foldTrackKey(String(r.track_id))),
  );
  const fresh: string[] = [];
  for (const raw of trackIds) {
    const id = normalizeRelativePath(raw);
    const key = foldTrackKey(id);
    if (!held.has(key)) {
      held.add(key);
      fresh.push(id);
    }
  }
  if (fresh.length === 0) {
    return 0;
  }
  const next = Number(
    (
      await tx.execute(
        'SELECT COALESCE(MAX(position), -1) + 1 AS next FROM playlist_items WHERE playlist_id = ?',
        [playlistId],
      )
    )[0].next,
  );
  for (let i = 0; i < fresh.length; i += INSERT_CHUNK) {
    const chunk = fresh.slice(i, i + INSERT_CHUNK);
    await tx.execute(
      `INSERT INTO playlist_items (playlist_id, track_id, track_key, position) VALUES ${chunk
        .map(() => '(?, ?, ?, ?)')
        .join(', ')} ON CONFLICT DO NOTHING`,
      chunk.flatMap((id, j) => [
        playlistId,
        id,
        foldTrackKey(id),
        next + i + j,
      ]),
    );
  }
  return fresh.length;
}
