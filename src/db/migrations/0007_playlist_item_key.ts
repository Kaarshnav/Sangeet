import { foldTrackKey } from '../../domain/paths';
import type { Migration } from '../migrate';

/**
 * Playlist items get the same Unicode-folded key as tracks (0002), so a file
 * whose name differs only in non-ASCII case (`é.mp3` and `É.mp3`) joins to one
 * playable entry instead of showing Unavailable (E05-REQ-32, 33, INV-4).
 * Existing items are backfilled in JS; no row is removed or reordered.
 */
export const migration0007: Migration = {
  version: 7,
  name: 'playlist_item_key',
  async up(tx) {
    await tx.execute(
      "ALTER TABLE playlist_items ADD COLUMN track_key TEXT NOT NULL DEFAULT ''",
    );
    const rows = await tx.execute(
      'SELECT rowid AS rid, track_id FROM playlist_items',
    );
    for (const row of rows) {
      await tx.execute('UPDATE playlist_items SET track_key = ? WHERE rowid = ?', [
        foldTrackKey(String(row.track_id)),
        row.rid,
      ]);
    }
    await tx.execute(
      'CREATE INDEX idx_playlist_items_key ON playlist_items(track_key)',
    );
  },
};
