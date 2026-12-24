import { OpSqliteDriver } from '../adapters/db/OpSqliteDriver';
import { SqliteRepositories } from '../adapters/db/SqliteRepositories';
import { NativeFileSystem } from '../adapters/files/NativeFileSystem';
import {
  NativeImportStorage,
  NativeIncomingFiles,
} from '../adapters/files/NativeImport';
import { NativeTagReader } from '../adapters/tags/NativeTagReader';
import { NowPlayingStore } from '../domain/services/NowPlayingStore';
import type { SettingsStore } from '../domain/ports/SettingsStore';
import type { IncomingFilesSource } from '../domain/ports/ImportStorage';
import { ImportService } from '../domain/services/ImportService';
import { ScanService } from '../domain/services/ScanService';

export interface AppServices {
  store: SqliteRepositories;
  /** Theme choice; absent in tests that do not need it. */
  settings?: SettingsStore;
  nowPlaying?: NowPlayingStore;
  scanner: ScanService;
  /** Absent where import is not wired (tests of other screens). */
  importer?: ImportService;
  incoming?: IncomingFilesSource;
}

/** Composition root: opens the database and wires the real adapters. */
export async function createAppServices(): Promise<AppServices> {
  const driver = await OpSqliteDriver.open();
  const store = new SqliteRepositories(driver);
  await store.integrityCheck();
  await store.runMigrations();
  const files = new NativeFileSystem();
  const scanner = new ScanService(files, new NativeTagReader(), store);
  const importer = new ImportService(files, new NativeImportStorage());
  return {
    store,
    settings: store,
    nowPlaying: new NowPlayingStore(),
    scanner,
    importer,
    incoming: new NativeIncomingFiles(),
  };
}
