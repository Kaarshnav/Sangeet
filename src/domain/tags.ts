import type { TagData } from './ports/TagReader';

/** "3/12" -> 3, 7 -> 7, anything unreadable or below 1 -> null (REQ-12). */
export function parseTrackNumber(value: unknown): number | null {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
      ? parseInt(value.trim(), 10)
      : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

function text(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function fileNameWithoutExtension(trackId: string): string {
  const name = trackId.slice(trackId.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

export interface DisplayTags {
  title: string;
  artist: string;
  album: string;
  albumArtist: string;
  trackNo: number | null;
  discNo: number | null;
}

/** Fills each missing field on its own, never all or nothing (REQ-13). */
export function withFallbacks(trackId: string, tags: TagData): DisplayTags {
  return {
    title: text(tags.title) ?? fileNameWithoutExtension(trackId),
    artist: text(tags.artist) ?? 'Unknown artist',
    album: text(tags.album) ?? 'Unknown album',
    albumArtist: text(tags.albumArtist) ?? '',
    trackNo: parseTrackNumber(tags.trackNo),
    discNo: parseTrackNumber(tags.discNo),
  };
}
