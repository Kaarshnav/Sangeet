import type { LibrarySong } from './LibraryStore';

export interface PlaylistRecord {
  id: number;
  name: string;
}

/** One row of the Playlists tab; counts leave out unavailable songs (E05-REQ-02, INV-4). */
export interface PlaylistSummary extends PlaylistRecord {
  availableCount: number;
  unavailableCount: number;
  /** Art paths of the first four available songs; null for a song without art (E05-REQ-14). */
  collage: (string | null)[];
}

/**
 * A playlist entry. A file that is missing has no library row: `available` is
 * false and title and artist are empty (AD-6, left join).
 */
export type PlaylistEntry = LibrarySong;

/** Playlist persistence; implemented over SQLite. Items hold a relative path, no foreign key (AD-6). */
export interface PlaylistStore {
  listPlaylists(): Promise<PlaylistSummary[]>;
  getPlaylist(id: number): Promise<PlaylistRecord | null>;
  /** Creates the playlist and adds `trackIds` in one transaction. */
  createPlaylist(name: string, trackIds: string[]): Promise<number>;
  renamePlaylist(id: number, name: string): Promise<void>;
  deletePlaylist(id: number): Promise<void>;
  /** Entries in saved order, missing files included and marked unavailable. */
  listEntries(id: number): Promise<PlaylistEntry[]>;
  /** Appends the ids not yet there, in order; returns how many were added. */
  addTracks(id: number, trackIds: string[]): Promise<number>;
  removeTrack(id: number, trackId: string): Promise<void>;
  /** Moves the entry at position `from` to `to` (0-based, dense) and saves at once. */
  moveEntry(id: number, from: number, to: number): Promise<void>;
  /** Ids of the playlists that hold the song. */
  playlistsHolding(trackId: string): Promise<number[]>;
}
