import type { LibrarySong } from '../ports/LibraryStore';
import type { Album, Artist } from './browse';
import { displayAlbum, displayArtist, displayTitle } from './songs';

/** Library search: letter case and Latin accents ignored, any script matched (E03-REQ-43 to 46). */

/**
 * NFD, drop combining accents U+0300 to U+036F, lower case. Marks of other
 * scripts (Devanagari vowel signs) are kept, as they change the word.
 */
// Latin letters with no decomposition, folded by hand (never touches other scripts).
const LATIN_FOLD: Record<string, string> = {
  '\u00f8': 'o',
  '\u00e6': 'ae',
  '\u0153': 'oe',
  '\u00df': 'ss',
  '\u0142': 'l',
  '\u0111': 'd',
  '\u0131': 'i',
};
export const foldSearch = (s: string | null | undefined) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(
      /[\u00f8\u00e6\u0153\u00df\u0142\u0111\u0131]/g,
      c => LATIN_FOLD[c],
    )
    .normalize('NFC');

// Folded text is cached per object, so a keystroke does not refold the library.
const folded = new WeakMap<object, { name: string; hay: string }>();
function foldedOf(o: object, name: string, ...fields: string[]) {
  let f = folded.get(o);
  if (!f) {
    f = {
      name: foldSearch(name),
      hay: fields.map(foldSearch).join('\u0001'),
    };
    folded.set(o, f);
  }
  return f;
}

export type SearchResult =
  | { kind: 'song'; id: string; name: string; song: LibrarySong }
  | { kind: 'album'; id: string; name: string; album: Album }
  | { kind: 'artist'; id: string; name: string; artist: Artist };

const TYPE_ORDER = { song: 0, album: 1, artist: 2 } as const;

/**
 * One mixed list: names that start with the query first, then by name; no grouping by type.
 * Every space-separated word of the query must appear in the title, album or artist.
 */
export function searchLibrary(
  songs: LibrarySong[],
  albums: Album[],
  artists: Artist[],
  query: string,
  locale?: string,
): SearchResult[] {
  const words = foldSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  const keyed: { r: SearchResult; name: string }[] = [];
  const add = (r: SearchResult, f: { name: string; hay: string }) => {
    if (words.every(w => f.hay.includes(w))) {
      keyed.push({ r, name: f.name });
    }
  };
  for (const song of songs) {
    const f = foldedOf(
      song,
      displayTitle(song),
      displayTitle(song),
      displayArtist(song),
      displayAlbum(song),
    );
    add({ kind: 'song', id: song.trackId, name: displayTitle(song), song }, f);
  }
  for (const album of albums) {
    const f = foldedOf(album, album.name, album.name, album.artist);
    add({ kind: 'album', id: album.key, name: album.name, album }, f);
  }
  for (const artist of artists) {
    const f = foldedOf(artist, artist.name, artist.name);
    add({ kind: 'artist', id: artist.key, name: artist.name, artist }, f);
  }
  const first = words[0];
  const rank = new Map(
    keyed.map(k => [k.r, k.name.startsWith(first) ? 0 : 1] as const),
  );
  const collator = new Intl.Collator(locale);
  return keyed
    .map(k => k.r)
    .sort(
      (a, b) =>
        rank.get(a)! - rank.get(b)! ||
        collator.compare(a.name, b.name) ||
        TYPE_ORDER[a.kind] - TYPE_ORDER[b.kind] ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
}

/** Songs of a result list, in list order, for replacing the queue (E03-REQ-46). */
export const resultSongs = (results: SearchResult[]): LibrarySong[] =>
  results.flatMap(r => (r.kind === 'song' ? [r.song] : []));
