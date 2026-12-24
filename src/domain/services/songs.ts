import type { LibrarySong } from '../ports/LibraryStore';

/** Row text and ordering rules for the Songs list (E03-REQ-13, 14, 22, 23). */

const baseName = (trackId: string) => {
  const name = trackId.slice(trackId.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
};

const blank = (s: string | null | undefined) => !s || s.trim() === '';

export const displayTitle = (s: LibrarySong) =>
  blank(s.title) ? baseName(s.trackId) : s.title;
export const displayArtist = (s: LibrarySong) =>
  blank(s.artist) ? 'Unknown artist' : s.artist;
export const displayAlbum = (s: LibrarySong) =>
  blank(s.album) ? 'Unknown album' : s.album;

/** "3:25", "1:02:03"; "--:--" for a missing, zero or invalid duration. */
export function formatDuration(durationMs: number | null | undefined): string {
  if (!durationMs || !Number.isFinite(durationMs) || durationMs <= 0) {
    return '--:--';
  }
  const total = Math.floor(durationMs / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** "3 minutes 25 seconds", "5 seconds", "1 hour 2 minutes 3 seconds"; zero parts dropped. Empty when unknown. */
export function spokenDuration(durationMs: number | null | undefined) {
  if (!durationMs || !Number.isFinite(durationMs) || durationMs <= 0) {
    return '';
  }
  const total = Math.floor(durationMs / 1000);
  const unit = (n: number, name: string) =>
    n > 0 ? [`${n} ${name}${n === 1 ? '' : 's'}`] : [];
  return [
    ...unit(Math.floor(total / 3600), 'hour'),
    ...unit(Math.floor((total % 3600) / 60), 'minute'),
    ...unit(total % 60, 'second'),
  ].join(' ');
}

export function songLabel(s: LibrarySong, nowPlaying: boolean): string {
  const parts = [displayTitle(s), displayArtist(s)];
  const spoken = spokenDuration(s.durationMs);
  if (spoken) {
    parts.push(spoken);
  }
  if (!s.available) {
    parts.push('Unavailable');
  }
  if (nowPlaying) {
    parts.push('now playing');
  }
  return parts.join(', ');
}

/**
 * Device-locale, accent-aware title order; a leading "The" is not ignored.
 * Ties fall back to the track id so the order is stable (EC S2.7).
 */
export function sortSongsByTitle(
  songs: LibrarySong[],
  locale?: string,
): LibrarySong[] {
  const collator = new Intl.Collator(locale);
  return [...songs].sort(
    (a, b) =>
      collator.compare(displayTitle(a), displayTitle(b)) ||
      (a.trackId < b.trackId ? -1 : a.trackId > b.trackId ? 1 : 0),
  );
}

export function songCounts(songs: LibrarySong[]) {
  const unavailable = songs.filter(s => !s.available).length;
  return { available: songs.length - unavailable, unavailable };
}
