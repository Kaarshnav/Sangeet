export interface TagData {
  title: string | null;
  artist: string | null;
  albumArtist: string | null;
  album: string | null;
  trackNo: number | null;
  discNo: number | null;
  genre: string | null;
  /** Release year when the file has one. */
  year?: number | null;
  /** Milliseconds, integer. */
  durationMs: number;
  /** Absolute path of the cached thumbnail file, never image bytes (AD-8). */
  artPath: string | null;
}

/** Reads tags for one file. Throws UnplayableFile for damaged files (INV-5). */
export interface TagReader {
  readTags(trackId: string): Promise<TagData>;
}
