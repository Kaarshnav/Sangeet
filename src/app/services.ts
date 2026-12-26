import { OpSqliteDriver } from '../adapters/db/OpSqliteDriver';
import { SqliteRepositories } from '../adapters/db/SqliteRepositories';
import { NativeFileSystem } from '../adapters/files/NativeFileSystem';
import {
  NativeImportStorage,
  NativeIncomingFiles,
} from '../adapters/files/NativeImport';
import { rntpEngine } from '../adapters/player/RntpPlayerEngine';
import { NativeTagReader } from '../adapters/tags/NativeTagReader';
import { NowPlayingStore } from '../domain/services/NowPlayingStore';
import type { SettingsStore } from '../domain/ports/SettingsStore';
import type { IncomingFilesSource } from '../domain/ports/ImportStorage';
import { PlaybackService } from '../domain/services/PlaybackService';
import { ImportService } from '../domain/services/ImportService';
import { PlaylistService } from '../domain/services/PlaylistService';
import { SessionService } from '../domain/services/SessionService';
import { ScanService } from '../domain/services/ScanService';

export interface AppServices {
  store: SqliteRepositories;
  /** Theme choice; absent in tests that do not need it. */
  settings?: SettingsStore;
  nowPlaying?: NowPlayingStore;
  /** Drives the audio engine from the store; absent in tests of other screens. */
  playback?: PlaybackService;
  /** Saves and restores the play session; absent in tests of other screens. */
  session?: SessionService;
  /** Playlists; absent in tests of other screens. */
  playlists?: PlaylistService;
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
  const nowPlaying = new NowPlayingStore();
  // The playback library sits behind the PlayerEngine port (AD-4); it is unproven on a device.
  const playback = new PlaybackService({
    engine: rntpEngine,
    store: nowPlaying,
    files,
    documentsDir: () => files.documentsPath(),
    settings: store,
  });
  const session = new SessionService({
    sessions: store,
    library: store,
    files,
    store: nowPlaying,
    playback,
  });
  return {
    store,
    session,
    settings: store,
    nowPlaying,
    playback,
    playlists: new PlaylistService(store),
    scanner,
    importer,
    incoming: new NativeIncomingFiles(),
  };
}
