import type { SqlExecutor } from './SqlDriver';

export interface MigrationResult {
  fromVersion: number;
  toVersion: number;
}

export interface TrackInsert {
  trackId: string;
  title: string;
  sizeBytes: number;
  mtimeMs: number;
}

export type InsertOutcome = 'inserted' | 'duplicate';

/**
 * Thin port (design notes): columns are minimal and later epics extend it.
 * Errors are typed: DbCorrupt, MigrationFailed.
 */
export interface Repositories {
  runMigrations(): Promise<MigrationResult>;
  transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T>;
  /** Resolves when the database is healthy, throws DbCorrupt otherwise. */
  integrityCheck(): Promise<void>;
  schemaVersion(): Promise<number>;
  /** Spike-level track access, enough to prove INV-2 and restart (NFR-06). */
  insertTrack(track: TrackInsert): Promise<InsertOutcome>;
  trackIds(): Promise<string[]>;
}
