import { DbCorrupt, MigrationFailed } from '../domain/errors';
import type { MigrationResult } from '../domain/ports/Repositories';
import type { SqlDriver, SqlExecutor } from '../domain/ports/SqlDriver';
import { migration0001 } from './migrations/0001_init';
import { migration0002 } from './migrations/0002_track_key';
import { migration0003 } from './migrations/0003_scan_guard';
import { migration0004 } from './migrations/0004_settings';
import { migration0005 } from './migrations/0005_album_fields';
import { migration0006 } from './migrations/0006_playlist_index';
import { migration0007 } from './migrations/0007_playlist_item_key';

export interface Migration {
  /** Consecutive integers starting at 1; also the PRAGMA user_version. */
  version: number;
  name: string;
  up(tx: SqlExecutor): Promise<void>;
}

export const MIGRATIONS: Migration[] = [
  migration0001,
  migration0002,
  migration0003,
  migration0004,
  migration0005,
  migration0006,
  migration0007,
];

export async function readVersion(db: SqlExecutor): Promise<number> {
  const rows = await db.execute('PRAGMA user_version');
  const value = rows[0]?.user_version;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new DbCorrupt(`Unreadable schema version: ${String(value)}`);
  }
  return value;
}

/**
 * Forward-only runner (AD-9). Each pending migration and its version bump run
 * in one transaction, so a failure rolls back and leaves the version unchanged.
 */
export async function runMigrations(
  db: SqlDriver,
  migrations: Migration[] = MIGRATIONS,
): Promise<MigrationResult> {
  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  sorted.forEach((m, i) => {
    if (m.version !== i + 1) {
      throw new Error(
        `Migrations must be consecutive from 1, got ${m.version}`,
      );
    }
  });
  const latest = sorted.length;
  const fromVersion = await readVersion(db);
  if (fromVersion > latest) {
    throw new DbCorrupt(
      `Database version ${fromVersion} is newer than this app (${latest})`,
    );
  }
  let current = fromVersion;
  for (const migration of sorted.slice(fromVersion)) {
    try {
      await db.transaction(async tx => {
        await migration.up(tx);
        // user_version cannot be bound; the value is a trusted integer.
        await tx.execute(`PRAGMA user_version = ${migration.version}`);
      });
      current = migration.version;
    } catch (error) {
      throw new MigrationFailed(migration.version, error);
    }
  }
  return { fromVersion, toVersion: current };
}

/** Throws DbCorrupt unless `PRAGMA integrity_check` reports ok (AD-9). */
export async function integrityCheck(db: SqlExecutor): Promise<void> {
  let rows;
  try {
    rows = await db.execute('PRAGMA integrity_check');
  } catch (error) {
    throw new DbCorrupt('Database could not be read', error);
  }
  const first = rows[0];
  const verdict = first ? Object.values(first)[0] : undefined;
  if (rows.length !== 1 || verdict !== 'ok') {
    throw new DbCorrupt(
      `Integrity check failed: ${rows
        .map(r => Object.values(r)[0])
        .join('; ')}`,
    );
  }
}
