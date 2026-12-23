import { open, type DB } from '@op-engineering/op-sqlite';
import { DbCorrupt } from '../../domain/errors';
import type {
  SqlDriver,
  SqlExecutor,
  SqlRow,
  SqlValue,
} from '../../domain/ports/SqlDriver';

const CORRUPT_PATTERN =
  /not a database|malformed|corrupt|SQLITE_NOTADB|SQLITE_CORRUPT/i;

/** Only genuine corruption maps to DbCorrupt; disk-full, permissions etc. do not. */
export function isCorruptionError(error: unknown): boolean {
  return CORRUPT_PATTERN.test(String((error as Error)?.message ?? error));
}

/** SqlDriver over op-sqlite. Only this adapter imports the library (AD-1). */
export class OpSqliteDriver implements SqlDriver {
  private constructor(private readonly db: DB) {}

  static async open(name = 'sangeet.db'): Promise<OpSqliteDriver> {
    let db: DB | undefined;
    try {
      db = open({ name });
      // Needed for favourites/recents cascade (AD-6); must be set outside a transaction.
      await db.execute('PRAGMA foreign_keys = ON');
      return new OpSqliteDriver(db);
    } catch (error) {
      try {
        db?.close();
      } catch {
        // Closing a half-open handle may itself fail; the original error matters.
      }
      throw isCorruptionError(error)
        ? new DbCorrupt('Database could not be opened', error)
        : error;
    }
  }

  async execute(sql: string, params: SqlValue[] = []): Promise<SqlRow[]> {
    const result = await this.db.execute(sql, params);
    return result.rows as SqlRow[];
  }

  async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    let value!: T;
    await this.db.transaction(async tx => {
      value = await fn({
        execute: async (sql, params = []) =>
          (
            await tx.execute(sql, params)
          ).rows as SqlRow[],
      });
    });
    return value;
  }

  async close(): Promise<void> {
    this.db.close();
  }
}
