import { PLAYLIST_NAME_MAX } from '../constants';
import type { PlaylistSummary } from '../ports/PlaylistStore';

/** Copy and rules for playlists (E05-REQ-04 to 13, UX pickers-and-import, playlist-detail). */

export const NAME_EMPTY = 'Name can\u2019t be empty';
export const MESSAGE_ALREADY = 'Already in this playlist';
export const MESSAGE_GONE = 'This playlist no longer exists';
export const MESSAGE_SAVE_FAILED = 'Couldn\u2019t save. Try again.';
export const MESSAGE_ORDER_SAVED = 'Order saved';
export const MESSAGE_UNAVAILABLE_ROW =
  'File not found. It may have been deleted or renamed.';
export const MESSAGE_REMOVE_HERE =
  'Removes it here only. The file stays on your iPhone.';
export const COPY_EMPTY_TITLE = 'No songs yet';
export const COPY_EMPTY_BODY =
  'Add songs from your library to build this playlist.';
export const COPY_ALL_UNAVAILABLE =
  'None of these files can be found, so Play and Shuffle are off.';

/** Cuts typed text to 60 characters by code point, so emoji count as one (E05-REQ-04). */
export function limitName(raw: string): string {
  const chars = Array.from(raw);
  return chars.length > PLAYLIST_NAME_MAX
    ? chars.slice(0, PLAYLIST_NAME_MAX).join('')
    : raw;
}

export type NameCheck = { ok: true; name: string } | { ok: false };

/** Trims, rejects empty, and cuts to 60 characters without splitting a character. */
export function cleanPlaylistName(raw: string): NameCheck {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { ok: false };
  }
  const chars = Array.from(trimmed);
  const name =
    chars.length > PLAYLIST_NAME_MAX
      ? chars.slice(0, PLAYLIST_NAME_MAX).join('').trim()
      : trimmed;
  return { ok: true, name };
}

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

export const createdMessage = (name: string, songs: number) =>
  songs > 0
    ? `Created \u201C${name}\u201D with ${plural(songs, 'song')}`
    : `Created \u201C${name}\u201D`;

/** One song into one playlist: "Added to <name>". */
export const addedMessage = (name: string) => `Added to ${name}`;

/** Add all on an album or artist: "Added 8, 2 already in playlist". */
export const bulkMessage = (added: number, already: number, name: string) =>
  added === 0
    ? MESSAGE_ALREADY
    : already === 0
    ? `Added ${added} to ${name}`
    : `Added ${added}, ${already} already in playlist`;

/** Add songs picker: "Added N to <playlist>". */
export const pickedMessage = (added: number, name: string) =>
  `Added ${added} to ${name}`;

/** "N songs · M min" from available songs only. */
export function detailSummary(availableCount: number, totalMs: number) {
  const minutes = Math.round(totalMs / 60000);
  return `${plural(availableCount, 'song')} \u00B7 ${minutes} min`;
}

/** Device-locale A to Z; ties keep creation order (E05-REQ-01). */
export function sortPlaylists(
  list: PlaylistSummary[],
  locale?: string,
): PlaylistSummary[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base' });
  return [...list].sort(
    (a, b) => collator.compare(a.name, b.name) || a.id - b.id,
  );
}
