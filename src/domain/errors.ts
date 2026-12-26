/**
 * Typed errors (architecture conventions, "Errors"). Adapters throw these;
 * the UI turns them into a short message and never crashes.
 */
export class AppError extends Error {
  readonly cause?: unknown;

  constructor(name: string, message: string, cause?: unknown) {
    super(message);
    this.name = name;
    this.cause = cause;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** A file exists but cannot be played or read (INV-5). Skip it, never crash. */
export class UnplayableFile extends AppError {
  readonly trackId: string;

  constructor(
    trackId: string,
    message = 'File could not be read',
    cause?: unknown,
  ) {
    super('UnplayableFile', `${message}: ${trackId}`, cause);
    this.trackId = trackId;
  }
}

/** The file for a track id is no longer on disk. */
export class FileMissing extends AppError {
  readonly trackId: string;

  constructor(trackId: string, cause?: unknown) {
    super('FileMissing', `File is missing: ${trackId}`, cause);
    this.trackId = trackId;
  }
}

/** The database failed its integrity check or is not a database (AD-9). */
export class DbCorrupt extends AppError {
  constructor(message = 'Database is damaged', cause?: unknown) {
    super('DbCorrupt', message, cause);
  }
}

/** A migration failed and was rolled back; the version is unchanged. */
export class MigrationFailed extends AppError {
  readonly version: number;

  constructor(version: number, cause?: unknown) {
    super(
      'MigrationFailed',
      `Migration ${version} failed and was rolled back`,
      cause,
    );
    this.version = version;
  }
}

/** The device ran out of storage while copying a file in (E02-REQ-41). */
export class StorageFull extends AppError {
  constructor(cause?: unknown) {
    super('StorageFull', 'Not enough storage to copy the file', cause);
  }
}

/** The playlist was deleted before the change reached the database. */
export class PlaylistGone extends AppError {
  constructor(id: number) {
    super('PlaylistGone', `Playlist ${id} no longer exists`);
  }
}
