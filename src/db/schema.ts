/**
 * Table and column names in one place. Columns are minimal on purpose;
 * later epics extend them with new migrations (AD-9, deferred decisions).
 */
export const TABLES = {
  artists: 'artists',
  albums: 'albums',
  tracks: 'tracks',
  playlists: 'playlists',
  playlistItems: 'playlist_items',
  favourites: 'favourites',
  recents: 'recents',
  sessionSnapshot: 'session_snapshot',
} as const;

export const SCHEMA_VERSION_PRAGMA = 'user_version';
