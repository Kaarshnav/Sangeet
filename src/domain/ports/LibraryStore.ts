export interface KnownTrack {
  trackId: string;
  sizeBytes: number;
  mtimeMs: number;
}

export interface TrackUpsert extends KnownTrack {
  title: string;
  artist: string;
  album: string;
  /** Empty string when the file has none. */
  albumArtist: string;
  trackNo: number | null;
  discNo: number | null;
  genre: string | null;
  year?: number | null;
  durationMs: number;
  artPath: string | null;
}

export interface LibrarySong {
  trackId: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  artPath: string | null;
  /** False when the file is missing; such a song is greyed, uncounted and never queued (INV-4). */
  available: boolean;
  /** Album artist tag; empty or absent when the file has none. */
  albumArtist?: string;
  trackNo?: number | null;
  discNo?: number | null;
  year?: number | null;
}

/** A file marked as being read, so a crash can be traced to it (INV-5). */
export interface InFlightRead extends KnownTrack {
  /** True when the file was read on its own (no other reads at the same time). */
  solo: boolean;
}

/** Library persistence the scan needs; implemented over SQLite. */
export interface LibraryStore {
  listKnownTracks(): Promise<KnownTrack[]>;
  upsertTracks(tracks: TrackUpsert[]): Promise<void>;
  /** Removes tracks and, with them, their favourites and recents (REQ-16). */
  removeTracks(trackIds: string[]): Promise<void>;
  countTracks(): Promise<number>;
  listSongs(): Promise<LibrarySong[]>;

  markInFlight(reads: InFlightRead[]): Promise<void>;
  clearInFlight(trackIds: string[]): Promise<void>;
  loadInFlight(): Promise<InFlightRead[]>;
  quarantine(tracks: KnownTrack[]): Promise<void>;
  /** Quarantined files, by size and date at the time of the crash. */
  loadQuarantine(): Promise<KnownTrack[]>;
  releaseQuarantine(trackIds: string[]): Promise<void>;
}
