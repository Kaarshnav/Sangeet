import { integrityCheck, readVersion, runMigrations } from '../../db/migrate';
import type {
  InsertOutcome,
  Repositories,
  TrackInsert,
} from '../../domain/ports/Repositories';
import type { SqlDriver, SqlExecutor } from '../../domain/ports/SqlDriver';
import { normalizeRelativePath } from '../../domain/paths';

/** Driver-agnostic Repositories; the op-sqlite driver is injected at the edge. */
export class SqliteRepositories implements Repositories {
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
    // Duplicates (any case, NFC-equal) are rejected by the unique primary key.
    const rows = await this.driver.execute(
      `INSERT INTO tracks (track_id, title, size_bytes, mtime_ms, added_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(track_id) DO NOTHING
       RETURNING track_id`,
      [trackId, track.title, track.sizeBytes, track.mtimeMs, Date.now()],
    );
    return rows.length === 1 ? 'inserted' : 'duplicate';
  }

  async trackIds(): Promise<string[]> {
    const rows = await this.driver.execute(
      'SELECT track_id FROM tracks ORDER BY track_id',
    );
    return rows.map(r => String(r.track_id));
  }
}
