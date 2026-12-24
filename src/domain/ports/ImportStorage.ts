/** A file received by Open in or AirDrop, not yet copied (E02-REQ-29). */
export interface IncomingFile {
  /** Opaque handle the platform gave the file. */
  id: string;
  name: string;
  sizeBytes: number;
}

/**
 * Copies received files into Documents. Paths are relative to Documents.
 * `copyIn` throws `StorageFull` when storage runs out and must leave no partial
 * file behind when it fails.
 */
export interface ImportStorage {
  /** Starts security-scoped access to a received file (E02-REQ-43). */
  startAccess(id: string): Promise<void>;
  stopAccess(id: string): Promise<void>;
  copyIn(id: string, tempPath: string): Promise<void>;
  /** Without `replace`, rejects when `destPath` exists; it never overwrites. */
  moveInto(tempPath: string, destPath: string, replace: boolean): Promise<void>;
  remove(path: string): Promise<void>;
  /** The batch is finished with these files; the platform may clean up. */
  release(ids: string[]): Promise<void>;
}

/** Where received files come from: queued ones after a cold start, then live ones. */
export interface IncomingFilesSource {
  takePending(): Promise<IncomingFile[]>;
  subscribe(listener: (files: IncomingFile[]) => void): () => void;
}
