import type { LibrarySong } from '../ports/LibraryStore';
import { displayAlbum, displayArtist, displayTitle } from './songs';

/** Grouping of songs into albums and artists (E03-REQ-26 to 28, 30, 31, 35, 36). */

export const VARIOUS_ARTISTS = 'Various artists';
export const UNKNOWN_ARTIST = 'Unknown artist';
export const UNKNOWN_ALBUM = 'Unknown album';

/** Names that differ only in letter case or surrounding spaces are one name (REQ-35). */
export const foldName = (s: string | null | undefined) =>
  (s ?? '').normalize('NFC').trim().toLowerCase();

export const VARIOUS_KEY = foldName(VARIOUS_ARTISTS);
export const UNKNOWN_ARTIST_KEY = foldName(UNKNOWN_ARTIST);
const UNKNOWN_ALBUM_KEY = foldName(UNKNOWN_ALBUM);

export interface Album {
  key: string;
  name: string;
  /** Album artist, the single track artist, or "Various artists". */
  artist: string;
  artistKey: string;
  compilation: boolean;
  year: number | null;
  /** Disc, then track order; unavailable songs included (shown greyed). */
  songs: LibrarySong[];
  /** Distinct disc numbers in order. */
  discs: number[];
  availableCount: number;
  durationMs: number;
  artPath: string | null;
}

export interface Artist {
  key: string;
  name: string;
  unknown: boolean;
  songs: LibrarySong[];
  albums: Album[];
  availableCount: number;
}

export interface LibraryIndex {
  albums: Album[];
  artists: Artist[];
  albumByKey: Map<string, Album>;
  /** Includes the virtual "Various artists" page when compilations exist. */
  artistByKey: Map<string, Artist>;
}

const fileName = (s: LibrarySong) =>
  s.trackId.slice(s.trackId.lastIndexOf('/') + 1);

function mostCommon<T>(values: T[], tie: (a: T, b: T) => number): T | null {
  const counts = new Map<T, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  let best: T | null = null;
  for (const [v, n] of counts) {
    if (
      best === null ||
      n > counts.get(best)! ||
      (n === counts.get(best)! && tie(v, best) < 0)
    ) {
      best = v;
    }
  }
  return best;
}

const asc = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Disc, then track number; unnumbered songs last, by file name (REQ-30). */
export function sortAlbumSongs(
  songs: LibrarySong[],
  locale?: string,
): LibrarySong[] {
  return sortAlbumSongsWith(songs, new Intl.Collator(locale));
}

function sortAlbumSongsWith(
  songs: LibrarySong[],
  collator: Intl.Collator,
): LibrarySong[] {
  const disc = (s: LibrarySong) => s.discNo ?? 1;
  return [...songs].sort((a, b) => {
    if (disc(a) !== disc(b)) {
      return disc(a) - disc(b);
    }
    const ta = a.trackNo ?? null;
    const tb = b.trackNo ?? null;
    if (ta !== null && tb !== null && ta !== tb) {
      return ta - tb;
    }
    if ((ta === null) !== (tb === null)) {
      return ta === null ? 1 : -1;
    }
    return (
      collator.compare(fileName(a), fileName(b)) || asc(a.trackId, b.trackId)
    );
  });
}

function buildAlbum(
  songs: LibrarySong[],
  key: string,
  collator: Intl.Collator,
): Album {
  const ordered = sortAlbumSongsWith(songs, collator);
  const available = ordered.filter(s => s.available);
  const artistNames = new Map<string, string[]>();
  for (const s of ordered) {
    const k = foldName(displayArtist(s));
    const list = artistNames.get(k) ?? [];
    list.push(displayArtist(s).trim());
    artistNames.set(k, list);
  }
  const albumArtist = mostCommon(
    ordered.map(s => (s.albumArtist ?? '').trim()).filter(Boolean),
    asc,
  );
  let artist: string;
  let compilation = false;
  if (albumArtist) {
    artist = albumArtist;
    compilation = foldName(albumArtist) === VARIOUS_KEY;
  } else if (artistNames.size > 1) {
    artist = VARIOUS_ARTISTS;
    compilation = true;
  } else {
    artist = mostCommon([...artistNames.values()][0], asc) ?? UNKNOWN_ARTIST;
  }
  if (compilation) {
    artist = VARIOUS_ARTISTS;
  }
  // Cover shared by most songs; ties go to the earlier track (REQ-27).
  const arts = (available.length ? available : ordered)
    .map(s => s.artPath)
    .filter((p): p is string => !!p);
  const artPath = mostCommon(arts, (a, b) => arts.indexOf(a) - arts.indexOf(b));
  const years = ordered
    .map(s => s.year ?? null)
    .filter((y): y is number => !!y && y > 0);
  return {
    key,
    name: displayAlbum(ordered[0]).trim(),
    artist,
    artistKey: foldName(artist),
    compilation,
    year: mostCommon(years, (a, b) => a - b),
    songs: ordered,
    discs: [...new Set(ordered.map(s => s.discNo ?? 1))],
    availableCount: available.length,
    durationMs: available.reduce((n, s) => n + (s.durationMs || 0), 0),
    artPath,
  };
}

function albumKey(s: LibrarySong): string {
  const name = foldName(displayAlbum(s));
  if (name === UNKNOWN_ALBUM_KEY) {
    return 'unknown-album';
  }
  return `${name}\u0000${foldName(s.albumArtist)}`;
}

function buildArtist(
  key: string,
  songs: LibrarySong[],
  albums: Album[],
  collator: Intl.Collator,
  name?: string,
): Artist {
  const spelled = mostCommon(
    songs.map(s => displayArtist(s).trim()),
    asc,
  );
  return {
    key,
    name:
      key === VARIOUS_KEY ? VARIOUS_ARTISTS : name ?? spelled ?? UNKNOWN_ARTIST,
    unknown: key === UNKNOWN_ARTIST_KEY,
    songs: [...songs].sort(
      (a, b) =>
        collator.compare(displayTitle(a), displayTitle(b)) ||
        asc(a.trackId, b.trackId),
    ),
    albums,
    availableCount: songs.filter(s => s.available).length,
  };
}

function sortAlbums(albums: Album[], collator: Intl.Collator): Album[] {
  return [...albums].sort(
    (a, b) =>
      Number(a.key === 'unknown-album') - Number(b.key === 'unknown-album') ||
      collator.compare(a.name, b.name) ||
      collator.compare(a.artist, b.artist) ||
      asc(a.key, b.key),
  );
}

/** Builds every album and artist once; pages and lists read from it. */
export function buildLibraryIndex(
  songs: LibrarySong[],
  locale?: string,
): LibraryIndex {
  const collator = new Intl.Collator(locale);
  const push = <T>(m: Map<string, T[]>, k: string, v: T) => {
    const list = m.get(k);
    if (list) {
      list.push(v);
    } else {
      m.set(k, [v]);
    }
  };
  const byAlbum = new Map<string, LibrarySong[]>();
  const byArtist = new Map<string, LibrarySong[]>();
  for (const s of songs) {
    push(byAlbum, albumKey(s), s);
    push(byArtist, foldName(displayArtist(s)), s);
  }
  const albums = sortAlbums(
    [...byAlbum].map(([k, list]) => buildAlbum(list, k, collator)),
    collator,
  );
  const albumByKey = new Map(albums.map(a => [a.key, a]));

  // Albums of an artist: those with their songs and those they are album artist of (REQ-33).
  const albumsOfArtist = new Map<string, Album[]>();
  for (const a of albums) {
    const keys = new Set([
      a.artistKey,
      ...a.songs.map(s => foldName(displayArtist(s))),
    ]);
    for (const k of keys) {
      push(albumsOfArtist, k, a);
    }
  }
  const artists = [...byArtist]
    .map(([k, list]) =>
      buildArtist(k, list, albumsOfArtist.get(k) ?? [], collator),
    )
    .sort(
      (a, b) =>
        Number(a.unknown) - Number(b.unknown) ||
        collator.compare(a.name, b.name) ||
        asc(a.key, b.key),
    );
  const artistByKey = new Map(artists.map(a => [a.key, a]));

  // Virtual "Various artists" page: every compilation and its songs.
  const compilations = albums.filter(a => a.compilation);
  if (compilations.length > 0) {
    const all = new Map<string, LibrarySong>();
    for (const s of [
      ...(byArtist.get(VARIOUS_KEY) ?? []),
      ...compilations.flatMap(a => a.songs),
    ]) {
      all.set(s.trackId, s);
    }
    artistByKey.set(
      VARIOUS_KEY,
      buildArtist(VARIOUS_KEY, [...all.values()], compilations, collator),
    );
  }
  // An album artist with no songs of their own: named after the album artist,
  // holding the songs of the albums they are album artist of (REQ-33).
  for (const [k, theirs] of albumsOfArtist) {
    if (!artistByKey.has(k)) {
      const mine = theirs.filter(a => a.artistKey === k);
      artistByKey.set(
        k,
        buildArtist(
          k,
          mine.flatMap(a => a.songs),
          theirs,
          collator,
          mine[0].artist,
        ),
      );
    }
  }
  return { albums, artists, albumByKey, artistByKey };
}

/** "2019 · 12 songs · 48 min"; year and minutes are left out when unknown (REQ-29, 32). */
export function albumSummary(album: Album): string {
  const n = album.availableCount;
  const parts: string[] = [];
  if (album.year) {
    parts.push(String(album.year));
  }
  parts.push(`${n} ${n === 1 ? 'song' : 'songs'}`);
  if (album.durationMs > 0) {
    parts.push(`${Math.max(1, Math.round(album.durationMs / 60000))} min`);
  }
  return parts.join(' · ');
}

export function artistSummary(artist: Artist): string {
  const a = artist.albums.length;
  const n = artist.availableCount;
  return `${a} ${a === 1 ? 'album' : 'albums'} · ${n} ${
    n === 1 ? 'song' : 'songs'
  }`;
}

export type AlbumRow =
  | { type: 'disc'; key: string; disc: number }
  | { type: 'track'; key: string; song: LibrarySong; number: number | null };

/** Rows of an album page; "Disc N" headings only when there are several discs (REQ-31). */
export function albumRows(album: Album): AlbumRow[] {
  const rows: AlbumRow[] = [];
  let disc: number | null = null;
  for (const song of album.songs) {
    const d = song.discNo ?? 1;
    if (album.discs.length > 1 && d !== disc) {
      rows.push({ type: 'disc', key: `disc-${d}`, disc: d });
    }
    disc = d;
    rows.push({
      type: 'track',
      key: song.trackId,
      song,
      number: song.trackNo ?? null,
    });
  }
  return rows;
}
