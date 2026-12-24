import type { LibrarySong } from '../ports/LibraryStore';

/** Home rules: greeting by hour and a faint page tint per cover (E03-REQ-47, 52). */

export type Greeting =
  | 'Good morning'
  | 'Good afternoon'
  | 'Good evening'
  | 'Hello';

export const HOME_LINE = 'Pick up the music';

/** Morning 05:00-11:59, afternoon 12:00-16:59, evening otherwise. */
export function greetingFor(date: Date): Greeting {
  const h = date.getHours();
  if (Number.isNaN(h)) {
    return 'Hello'; // Invalid clock.
  }
  if (h >= 5 && h < 12) {
    return 'Good morning';
  }
  if (h >= 12 && h < 17) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

/** Alpha of the wash over the page colour: faint, so text contrast stays AA. */
export const TINT_ALPHA = 0.1;

/**
 * Stable wash colour for a cover. The image pixels cannot be read in JS without
 * a native module, so the hue comes from the cover's path; epic 4's adaptive
 * backdrop can replace this function with a real dominant colour.
 * Returns null without a cover (plain page colour).
 */
export function coverTint(artPath: string | null): string | null {
  if (!artPath) {
    return null;
  }
  let h = 0;
  for (let i = 0; i < artPath.length; i++) {
    h = (h * 31 + artPath.charCodeAt(i)) % 1000003;
  }
  return `hsla(${h % 360}, 70%, 50%, ${TINT_ALPHA})`;
}

/** Recent songs that still exist in the library, once each, order kept. */
export function cleanRecent(
  recent: LibrarySong[],
  songs: LibrarySong[],
): LibrarySong[] {
  const byId = new Map(songs.map(s => [s.trackId, s]));
  const seen = new Set<string>();
  const out: LibrarySong[] = [];
  for (const r of recent) {
    const s = byId.get(r.trackId);
    if (s && s.available && !seen.has(s.trackId)) {
      seen.add(s.trackId);
      out.push(s);
    }
  }
  return out;
}
