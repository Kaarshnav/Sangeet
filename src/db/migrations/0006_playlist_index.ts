import type { Migration } from '../migrate';

/**
 * Playlist items are keyed by (playlist, track), so "which playlists hold this
 * song" (the Add to playlist sheet, E05-REQ-11) needs an index on track_id.
 * No data changes: existing playlists, items and their order are kept (E05-REQ-34).
 */
export const migration0006: Migration = {
  version: 6,
  name: 'playlist_index',
  async up(tx) {
    await tx.execute(
      'CREATE INDEX idx_playlist_items_track ON playlist_items(track_id)',
    );
  },
};
