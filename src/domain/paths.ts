/**
 * Track identity helpers (AD-5, INV-2): a track id is the path relative to
 * Documents, Unicode NFC-normalised. Absolute paths exist only at runtime.
 * Case-insensitivity is enforced by the database index, not here, so the
 * original casing is preserved for display and for building file paths.
 */

function stripSlashes(value: string): string {
  return value.replace(/^\/+/, '').replace(/\/+$/, '');
}

/** NFC-normalise, drop leading and duplicate slashes. */
export function normalizeRelativePath(relativePath: string): string {
  if (relativePath.includes('\0')) {
    throw new Error('Invalid relative path: contains NUL');
  }
  const cleaned = relativePath.normalize('NFC').replace(/\/{2,}/g, '/');
  const trimmed = stripSlashes(cleaned);
  const segments = trimmed.split('/');
  if (
    trimmed === '' ||
    segments.some(s => s === '..' || s === '.' || s === '')
  ) {
    throw new Error(`Invalid relative path: ${relativePath}`);
  }
  return trimmed;
}

/** Turn an absolute file path into a track id relative to `documentsDir`. */
export function toTrackId(absolutePath: string, documentsDir: string): string {
  // iOS can report the same folder as /var/... or /private/var/...
  const canon = (p: string) =>
    p.normalize('NFC').replace(/^\/private(?=\/var\/)/, '');
  const root = canon(documentsDir).replace(/\/+$/, '') + '/';
  const abs = canon(absolutePath);
  if (!abs.startsWith(root)) {
    throw new Error(`Path is outside Documents: ${absolutePath}`);
  }
  return normalizeRelativePath(abs.slice(root.length));
}

/** Build the absolute path at runtime from the current Documents location. */
export function toAbsolutePath(documentsDir: string, trackId: string): string {
  return `${documentsDir.replace(/\/+$/, '')}/${normalizeRelativePath(
    trackId,
  )}`;
}

/**
 * Unicode-folded key for case-insensitive identity (E01-REQ-23). SQLite NOCASE
 * folds ASCII only, so `Ärger.mp3` and `ärger.mp3` need this JS fold. The
 * track id keeps its original case; only this key is lowercased.
 */
export function foldTrackKey(relativePath: string): string {
  return relativePath.normalize('NFC').toLowerCase().normalize('NFC');
}

/** Encode each path segment so '#', '?' and '%' in file names stay part of the path. */
export function fileUrl(absolutePath: string): string {
  return `file://${absolutePath.split('/').map(encodeURIComponent).join('/')}`;
}
