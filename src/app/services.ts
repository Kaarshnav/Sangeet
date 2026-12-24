import { OpSqliteDriver } from '../adapters/db/OpSqliteDriver';
import { SqliteRepositories } from '../adapters/db/SqliteRepositories';
import { NativeFileSystem } from '../adapters/files/NativeFileSystem';
import { NativeTagReader } from '../adapters/tags/NativeTagReader';
import { ScanService } from '../domain/services/ScanService';

export interface AppServices {
  store: SqliteRepositories;
  scanner: ScanService;
}

/** Composition root: opens the database and wires the real adapters. */
export async function createAppServices(): Promise<AppServices> {
  const driver = await OpSqliteDriver.open();
  const store = new SqliteRepositories(driver);
  await store.integrityCheck();
  await store.runMigrations();
  const scanner = new ScanService(
    new NativeFileSystem(),
    new NativeTagReader(),
    store,
  );
  return { store, scanner };
}
