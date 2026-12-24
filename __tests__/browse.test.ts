import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import {
  albumRows,
  albumSummary,
  artistSummary,
  buildLibraryIndex,
  sortAlbumSongs,
} from '../src/domain/services/browse';

const song = (id: string, over: Partial<LibrarySong> = {}): LibrarySong => ({
  trackId: `${id}.mp3`,
  title: id,
  artist: 'Artist',
  album: 'Album',
  durationMs: 60000,
  artPath: null,
  available: true,
  albumArtist: '',
  trackNo: null,
  discNo: null,
  year: null,
  ...over,
});

describe('album grouping (E03-REQ-26)', () => {
  it('files songs with no album tag under one Unknown album', () => {
    const idx = buildLibraryIndex([
      song('a', { album: 'Unknown album', artist: 'X' }),
      song('b', { album: 'Unknown album', artist: 'Y' }),
      song('c', { album: '  ', artist: 'Z' }),
    ]);
    expect(idx.albums.map(a => a.name)).toEqual(['Unknown album']);
    expect(idx.albums[0].songs).toHaveLength(3);
  });

  it('groups by album name and album artist, ignoring case and spaces', () => {
    const idx = buildLibraryIndex([
      song('a', { album: 'Hits', albumArtist: 'One' }),
      song('b', { album: 'hits ', albumArtist: 'one' }),
      song('c', { album: 'Hits', albumArtist: 'Two' }),
    ]);
    expect(idx.albums).toHaveLength(2);
  });
});

describe('compilations (E03-REQ-28)', () => {
  it('shows Various artists when songs differ in artist and no album artist is set', () => {
    const idx = buildLibraryIndex([
      song('a', { album: 'Mix', artist: 'A' }),
      song('b', { album: 'Mix', artist: 'B' }),
      song('c', { album: 'Mix', artist: 'C' }),
    ]);
    expect(idx.albums).toHaveLength(1);
    expect(idx.albums[0]).toMatchObject({
      artist: 'Various artists',
      compilation: true,
    });
    const page = idx.artistByKey.get('various artists')!;
    expect(page.songs).toHaveLength(3);
    expect(page.albums.map(a => a.name)).toEqual(['Mix']);
    // Each artist still sees the compilation.
    expect(idx.artistByKey.get('a')!.albums.map(a => a.name)).toEqual(['Mix']);
  });

  it('uses the album artist when there is one, and the single artist otherwise', () => {
    const idx = buildLibraryIndex([
      song('a', { album: 'Duet', artist: 'A', albumArtist: 'Band' }),
      song('b', { album: 'Duet', artist: 'B', albumArtist: 'Band' }),
      song('c', { album: 'Solo', artist: 'Sam' }),
    ]);
    const by = (n: string) => idx.albums.find(a => a.name === n)!;
    expect(by('Duet')).toMatchObject({ artist: 'Band', compilation: false });
    expect(by('Solo').artist).toBe('Sam');
    // An album artist with no songs of their own still opens a page.
    expect(idx.artistByKey.get('band')!.albums.map(a => a.name)).toEqual([
      'Duet',
    ]);
  });
});

describe('album cover (E03-REQ-27)', () => {
  it('picks the cover shared by most songs, else none', () => {
    const idx = buildLibraryIndex([
      song('a', { album: 'X', artPath: '/1.jpg' }),
      song('b', { album: 'X', artPath: '/2.jpg' }),
      song('c', { album: 'X', artPath: '/2.jpg' }),
      song('d', { album: 'Y' }),
    ]);
    expect(idx.albums.find(a => a.name === 'X')!.artPath).toBe('/2.jpg');
    expect(idx.albums.find(a => a.name === 'Y')!.artPath).toBeNull();
  });
});

describe('track order and rows (E03-REQ-30, 31)', () => {
  const songs = [
    song('z-last', { trackNo: null }),
    song('b2', { trackNo: 2 }),
    song('d2t1', { discNo: 2, trackNo: 1 }),
    song('a1', { trackNo: 1 }),
    song('a-first-unnumbered', { trackNo: null }),
  ];

  it('orders by disc, then track, with unnumbered last by file name', () => {
    expect(sortAlbumSongs(songs).map(s => s.title)).toEqual([
      'a1',
      'b2',
      'a-first-unnumbered',
      'z-last',
      'd2t1',
    ]);
  });

  it('adds Disc headings only for several discs and keeps track numbers per disc', () => {
    const album = buildLibraryIndex(songs).albums[0];
    const rows = albumRows(album);
    expect(rows.filter(r => r.type === 'disc').map(r => r.key)).toEqual([
      'disc-1',
      'disc-2',
    ]);
    const last = rows[rows.length - 1];
    expect(last).toMatchObject({ type: 'track', number: 1 });
    const one = buildLibraryIndex([song('a'), song('b')]).albums[0];
    expect(albumRows(one).some(r => r.type === 'disc')).toBe(false);
  });
});

describe('album summary (E03-REQ-29, 32, INV-4)', () => {
  it('writes year, songs and minutes and omits a missing year', () => {
    const withYear = buildLibraryIndex([
      song('a', { year: 2019, durationMs: 90000 }),
      song('b', { year: 2019, durationMs: 90000 }),
    ]).albums[0];
    expect(albumSummary(withYear)).toBe('2019 · 2 songs · 3 min');
    const noYear = buildLibraryIndex([song('a'), song('b')]).albums[0];
    expect(albumSummary(noYear)).toBe('2 songs · 2 min');
  });

  it('reads "1 song" for a single-song album', () => {
    const one = buildLibraryIndex([song('a')]).albums[0];
    expect(albumSummary(one)).toBe('1 song · 1 min');
  });

  it('leaves unavailable songs out of counts and minutes', () => {
    const album = buildLibraryIndex([
      song('a', { durationMs: 120000 }),
      song('b', { available: false, durationMs: 600000 }),
    ]).albums[0];
    expect(album.songs).toHaveLength(2);
    expect(albumSummary(album)).toBe('1 song · 2 min');
  });
});

describe('artists (E03-REQ-34, 35, 36, 37)', () => {
  it('merges names that differ in case or surrounding spaces', () => {
    const idx = buildLibraryIndex([
      song('a', { artist: 'ABBA' }),
      song('b', { artist: 'abba ' }),
      song('c', { artist: 'ABBA' }),
    ]);
    expect(idx.artists).toHaveLength(1);
    expect(idx.artists[0]).toMatchObject({ name: 'ABBA', availableCount: 3 });
  });

  it('lists Unknown artist last and flags it', () => {
    const idx = buildLibraryIndex([
      song('a', { artist: 'Unknown artist' }),
      song('b', { artist: 'Zed' }),
    ]);
    expect(idx.artists.map(a => a.name)).toEqual(['Zed', 'Unknown artist']);
    expect(idx.artists[1].unknown).toBe(true);
    expect(idx.artistByKey.get('unknown artist')!.songs).toHaveLength(1);
  });

  it('counts albums and available songs for an artist page', () => {
    const idx = buildLibraryIndex([
      ...[1, 2, 3, 4].map(n => song(`s${n}`, { album: `Album ${n}` })),
      song('gone', { album: 'Album 4', available: false }),
    ]);
    const artist = idx.artistByKey.get('artist')!;
    expect(artistSummary(artist)).toBe('4 albums · 4 songs');
    expect(artist.songs).toHaveLength(5);
  });
});

describe('album artist pages (E03-REQ-33)', () => {
  const duet = [
    song('a', { album: 'Duet', artist: 'A', albumArtist: 'Band' }),
    song('b', { album: 'Duet', artist: 'B', albumArtist: 'Band' }),
    song('c', { album: 'Solo', artist: 'Other' }),
  ];

  it('names the page after the album artist and holds that album and its songs', () => {
    const page = buildLibraryIndex(duet).artistByKey.get('band')!;
    expect(page.name).toBe('Band');
    expect(page.albums.map(a => a.name)).toEqual(['Duet']);
    expect(page.songs.map(s => s.title)).toEqual(['a', 'b']);
  });

  it('lists an album on the page of an artist who is only its album artist', () => {
    const idx = buildLibraryIndex([
      song('a', { album: 'Duet', artist: 'A', albumArtist: 'A' }),
      song('b', { album: 'Duet', artist: 'B', albumArtist: 'A' }),
      song('c', { album: 'Other', artist: 'B' }),
    ]);
    // B has songs on "Duet" and "Other"; A is album artist of "Duet".
    expect(idx.artistByKey.get('b')!.albums.map(a => a.name)).toEqual([
      'Duet',
      'Other',
    ]);
    expect(idx.artistByKey.get('a')!.albums.map(a => a.name)).toEqual(['Duet']);
  });

  it('includes the album on a page whose artist has songs elsewhere but is album artist here', () => {
    const idx = buildLibraryIndex([
      song('a', { album: 'Tribute', artist: 'X', albumArtist: 'Y' }),
      song('b', { album: 'Own', artist: 'Y' }),
    ]);
    expect(idx.artistByKey.get('y')!.albums.map(a => a.name)).toEqual([
      'Own',
      'Tribute',
    ]);
  });
});
