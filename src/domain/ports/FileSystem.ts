export type DirEntryKind = 'file' | 'dir' | 'other';

/** One entry of a folder listing. Hidden names are included; the scan filters. */
export interface DirEntry {
  name: string;
  /** Symbolic links report the kind of their target. */
  kind: DirEntryKind;
  sizeBytes: number;
  mtimeMs: number;
  /** Identity of the real file or folder (device and inode), to detect loops. */
  id: string;
  /** True when the file lives in iCloud and is not on the device yet (INV-4). */
  notDownloaded: boolean;
}

export interface DirListing {
  /** Identity of the listed folder itself, so a link back to it is detected. */
  id: string;
  entries: DirEntry[];
}

export interface FileStat {
  sizeBytes: number;
  mtimeMs: number;
}

/** Read-only file system view of Documents. Paths are relative; '' is the root. */
export interface FileSystem {
  listDirectory(relativePath: string): Promise<DirListing>;
  /** Null when the file no longer exists. */
  statFile(relativePath: string): Promise<FileStat | null>;
}
