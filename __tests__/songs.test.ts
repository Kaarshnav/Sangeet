import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import {
  displayAlbum,
  displayArtist,
  displayTitle,
  formatDuration,
  songCounts,
  songLabel,
  sortSongsByTitle,
  spokenDuration,
} from '../src/domain/services/songs';

const song = (over: Partial<LibrarySong> = {}): LibrarySong => ({
  trackId: 'a.mp3',
  title: 'A',
  artist: 'Artist',
  album: 'Album',
  durationMs: 205000,
  artPath: null,
  available: true,
  ...over,
});

describe('title order (E03-REQ-13, 14)', () => {
  it('orders accents by locale and keeps "The" under T', () => {
    const titles = [
      'Zebra',
      'Éclair',
      'eagle',
      'The Wall',
      'Apple',
      'Ärger',
      'Tango',
    ];
    const sorted = sortSongsByTitle(
      titles.map((t, i) => song({ trackId: `${i}.mp3`, title: t })),
      'en',
    ).map(s => s.title);
    expect(sorted).toEqual([
      'Apple',
      'Ärger',
      'eagle',
      'Éclair',
      'Tango',
      'The Wall',
      'Zebra',
    ]);
  });

  it('uses the locale rules it is given (Swedish puts Ä after Z)', () => {
    const sorted = sortSongsByTitle(
      ['Ärger', 'Zebra', 'Apple'].map((t, i) =>
        song({ trackId: `${i}.mp3`, title: t }),
      ),
      'sv',
    ).map(s => s.title);
    expect(sorted).toEqual(['Apple', 'Zebra', 'Ärger']);
  });

  it('does not use natural number order', () => {
    const sorted = sortSongsByTitle(
      ['Track 10', 'Track 2'].map((t, i) =>
        song({ trackId: `${i}.mp3`, title: t }),
      ),
      'en',
    ).map(s => s.title);
    expect(sorted).toEqual(['Track 10', 'Track 2']);
  });

  it('is stable for equal titles, by track id', () => {
    const sorted = sortSongsByTitle([
      song({ trackId: 'b.mp3', title: 'Same' }),
      song({ trackId: 'a.mp3', title: 'Same' }),
    ]);
    expect(sorted.map(s => s.trackId)).toEqual(['a.mp3', 'b.mp3']);
  });
});

describe('row text (E03-REQ-22, 23)', () => {
  it('falls back to the file name and Unknown labels', () => {
    const s = song({
      trackId: 'Dir/My Song.flac',
      title: ' ',
      artist: '',
      album: '',
    });
    expect(displayTitle(s)).toBe('My Song');
    expect(displayArtist(s)).toBe('Unknown artist');
    expect(displayAlbum(s)).toBe('Unknown album');
  });

  it.each([0, null, undefined, NaN, -5])('shows --:-- for duration %p', d => {
    expect(formatDuration(d as number)).toBe('--:--');
    expect(spokenDuration(d as number)).toBe('');
  });

  it('formats minutes and hours', () => {
    expect(formatDuration(205000)).toBe('3:25');
    expect(formatDuration(3723000)).toBe('1:02:03');
    expect(spokenDuration(205000)).toBe('3 minutes 25 seconds');
    expect(spokenDuration(60000)).toBe('1 minute');
    expect(spokenDuration(5000)).toBe('5 seconds');
    expect(spokenDuration(3723000)).toBe('1 hour 2 minutes 3 seconds');
    expect(spokenDuration(3600000)).toBe('1 hour');
  });
});

describe('VoiceOver label and counts (E03-REQ-20, 53)', () => {
  it('reads title, artist and duration, adding now playing', () => {
    expect(songLabel(song({ title: 'Song' }), false)).toBe(
      'Song, Artist, 3 minutes 25 seconds',
    );
    expect(songLabel(song({ title: 'Song' }), true)).toBe(
      'Song, Artist, 3 minutes 25 seconds, now playing',
    );
  });

  it('counts exclude unavailable songs', () => {
    expect(
      songCounts([
        song(),
        song({ available: false }),
        song({ available: false }),
      ]),
    ).toEqual({ available: 1, unavailable: 2 });
  });
});
