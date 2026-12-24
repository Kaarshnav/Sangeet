import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { buildLibraryIndex } from '../src/domain/services/browse';
import {
  foldSearch,
  resultSongs,
  searchLibrary,
} from '../src/domain/services/search';

const song = (id: string, over: Partial<LibrarySong> = {}): LibrarySong => ({
  trackId: `${id}.mp3`,
  title: id,
  artist: 'Artist',
  album: 'Album',
  durationMs: 1000,
  artPath: null,
  available: true,
  ...over,
});

const run = (songs: LibrarySong[], q: string) => {
  const idx = buildLibraryIndex(songs);
  return searchLibrary(songs, idx.albums, idx.artists, q, 'en');
};
const names = (r: ReturnType<typeof run>) => r.map(x => `${x.kind}:${x.name}`);

describe('loose matching (E03-REQ-44)', () => {
  it('ignores case and accents', () => {
    const songs = [song('Café del Mar')];
    for (const q of ['cafe', 'CAFÉ', 'café', 'cafe DEL']) {
      expect(names(run(songs, q))).toContain('song:Café del Mar');
    }
    expect(foldSearch('Ünï')).toBe('uni');
  });

  it('matches Hindi text and keeps vowel signs distinct', () => {
    const songs = [
      song('कभी', { artist: 'अरिजीत' }),
      song('कुछ', { artist: 'X' }),
    ];
    expect(names(run(songs, 'कभी'))).toEqual(['song:कभी']);
    expect(names(run(songs, 'अरिजीत'))).toContain('artist:अरिजीत');
    expect(run(songs, 'कु').map(r => r.name)).toEqual(['कुछ']);
  });
});

describe('mixed results (E03-REQ-43, 46)', () => {
  const songs = [
    song('Abbey Road Medley', { artist: 'Other', album: 'Misc' }),
    song('Come Together', { artist: 'The Beatles', album: 'Abbey Road' }),
    song('Beat It', { artist: 'MJ', album: 'Thriller' }),
  ];

  it('lists songs, albums and artists together, prefix matches first', () => {
    expect(names(run(songs, 'bea'))).toEqual([
      'song:Beat It',
      'album:Abbey Road',
      'song:Come Together',
      'artist:The Beatles',
    ]);
    expect(names(run(songs, 'abbey'))).toEqual([
      'album:Abbey Road',
      'song:Abbey Road Medley',
      'song:Come Together',
    ]);
  });

  it('needs every word and returns nothing for a blank query', () => {
    expect(names(run(songs, 'abbey beatles'))).toEqual([
      'album:Abbey Road',
      'song:Come Together',
    ]);
    expect(run(songs, '   ')).toEqual([]);
    expect(run(songs, 'zzzz')).toEqual([]);
  });

  it('extracts the song results in list order', () => {
    expect(resultSongs(run(songs, 'abbey')).map(s => s.title)).toEqual([
      'Abbey Road Medley',
      'Come Together',
    ]);
  });
});

describe('Latin folding and speed', () => {
  it('folds letters without a decomposition', () => {
    expect(names(run([song('Łódź')], 'lodz'))).toContain('song:Łódź');
    expect(names(run([song('Motörhead')], 'motorhead'))).toContain(
      'song:Motörhead',
    );
    expect(foldSearch('Øæœßłđı')).toBe('oaeoessldi');
    expect(foldSearch('कभी')).toBe('कभी');
  });

  it('searches 5,000 songs well under 300 ms', () => {
    const songs = Array.from({ length: 5000 }, (_, i) =>
      song(`Track ${i} Éa`, {
        artist: `Artist ${i % 300}`,
        album: `Alb ${i % 500}`,
      }),
    );
    const idx = buildLibraryIndex(songs);
    searchLibrary(songs, idx.albums, idx.artists, 'e', 'en'); // warm the fold cache
    const t = Date.now();
    const r = searchLibrary(songs, idx.albums, idx.artists, 'a', 'en');
    expect(r.length).toBeGreaterThan(5000);
    expect(Date.now() - t).toBeLessThan(150);
  });
});
