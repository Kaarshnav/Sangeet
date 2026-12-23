import { DatabaseSync } from 'node:sqlite';
import type {
  SqlDriver,
  SqlExecutor,
  SqlRow,
  SqlValue,
} from '../src/domain/ports/SqlDriver';

/**
 * Real SQLite (Node's built-in) behind the SqlDriver port, so migration,
 * rollback and case tests run against genuine SQL semantics. Test-only.
 */
export class NodeSqliteDriver implements SqlDriver {
  readonly db: DatabaseSync;

  constructor(path = ':memory:') {
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA foreign_keys = ON');
  }

  async execute(sql: string, params: SqlValue[] = []): Promise<SqlRow[]> {
    return this.db.prepare(sql).all(...params) as SqlRow[];
  }

  async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    this.db.exec('BEGIN');
    try {
      const value = await fn(this);
      this.db.exec('COMMIT');
      return value;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }
}
