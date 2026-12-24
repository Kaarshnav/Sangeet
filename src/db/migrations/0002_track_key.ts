import type { Migration } from '../migrate';
import { foldTrackKey } from '../../domain/paths';

/**
 * Adds tracks.track_key, the Unicode-folded unique key (E01-REQ-23). Existing
 * rows are backfilled in JS. If two existing rows fold to the same key (same
 * file, different non-ASCII case), the earliest row is kept and the later ones
 * are removed so the unique index can be built; they were the same file.
 */
export const migration0002: Migration = {
  version: 2,
  name: 'track_key',
  async up(tx) {
    await tx.execute('ALTER TABLE tracks ADD COLUMN track_key TEXT');
    const rows = await tx.execute(
      'SELECT rowid AS rid, track_id FROM tracks ORDER BY rowid',
    );
    const seen = new Set<string>();
    for (const row of rows) {
      const key = foldTrackKey(String(row.track_id));
      if (seen.has(key)) {
        await tx.execute('DELETE FROM tracks WHERE rowid = ?', [row.rid]);
        continue;
      }
      seen.add(key);
      await tx.execute('UPDATE tracks SET track_key = ? WHERE rowid = ?', [
        key,
        row.rid,
      ]);
    }
    await tx.execute(
      'CREATE UNIQUE INDEX idx_tracks_track_key ON tracks(track_key)',
    );
  },
};
