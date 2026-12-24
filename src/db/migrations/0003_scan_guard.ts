import type { Migration } from '../migrate';

/**
 * Scan crash guard (INV-5). A tag parser that crashes the process cannot be
 * caught, so the scan marks each file before reading it. A mark still present
 * at the next launch names the file that was being read when the app died.
 * Quarantined files are skipped until their size or modified date changes.
 */
export const migration0003: Migration = {
  version: 3,
  name: 'scan_guard',
  async up(tx) {
    await tx.execute(`CREATE TABLE scan_inflight (
      track_id TEXT NOT NULL PRIMARY KEY COLLATE NOCASE,
      size_bytes INTEGER NOT NULL,
      mtime_ms INTEGER NOT NULL,
      solo INTEGER NOT NULL DEFAULT 0
    )`);
    await tx.execute(`CREATE TABLE scan_quarantine (
      track_id TEXT NOT NULL PRIMARY KEY COLLATE NOCASE,
      size_bytes INTEGER NOT NULL,
      mtime_ms INTEGER NOT NULL
    )`);
  },
};
