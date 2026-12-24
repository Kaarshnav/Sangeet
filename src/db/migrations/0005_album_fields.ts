import type { Migration } from '../migrate';

/**
 * Keeps the raw album-artist tag and the year, which Albums and Artists need
 * (E03-REQ-26 to 29). The albums table folds a missing album artist into the
 * track artist, so it cannot tell a compilation from a solo album.
 * Existing rows get a fake modified date so the next scan reads them again.
 */
export const migration0005: Migration = {
  version: 5,
  name: 'album_fields',
  async up(tx) {
    await tx.execute(
      "ALTER TABLE tracks ADD COLUMN album_artist TEXT NOT NULL DEFAULT ''",
    );
    await tx.execute('ALTER TABLE tracks ADD COLUMN release_year INTEGER');
    await tx.execute('UPDATE tracks SET mtime_ms = -1');
  },
};
