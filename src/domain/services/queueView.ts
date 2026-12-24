import type { LibrarySong } from '../ports/LibraryStore';
import type { QueueView } from './NowPlayingStore';

/** One upcoming row; `position` is its place in the play order (what commands take). */
export interface QueueRow {
  key: string;
  position: number;
  song: LibrarySong;
  /** 1-based place among the rows shown, and how many are shown (E04-REQ-69). */
  rank: number;
  total: number;
  group: 'next' | 'from';
}

export interface QueueSections {
  current: LibrarySong | null;
  playingNext: QueueRow[];
  nextFrom: QueueRow[];
}

/**
 * Groups the play order for the queue sheet. A song that is unknown or
 * unavailable is left out but keeps its place in the order (E04-REQ-68).
 */
export function buildQueue(
  view: QueueView,
  resolve: (trackId: string) => LibrarySong | undefined,
): QueueSections {
  const current =
    view.index >= 0 ? resolve(view.ids[view.index]) ?? null : null;
  const rows: QueueRow[] = [];
  for (let i = view.index + 1; i < view.ids.length; i++) {
    const song = resolve(view.ids[i]);
    if (song && song.available) {
      rows.push({
        key: `${i}:${song.trackId}`,
        position: i,
        song,
        rank: 0,
        total: 0,
        group: i <= view.index + view.upNext ? 'next' : 'from',
      });
    }
  }
  rows.forEach((r, n) => {
    r.rank = n + 1;
    r.total = rows.length;
  });
  return {
    current,
    playingNext: rows.filter(r => r.group === 'next'),
    nextFrom: rows.filter(r => r.group === 'from'),
  };
}

/** Play-order position a Move up, Move down or Move to top asks for, or null when it does nothing. */
export function moveTarget(
  rows: QueueRow[],
  row: QueueRow,
  action: 'up' | 'down' | 'top',
): number | null {
  const at = rows.findIndex(r => r.position === row.position);
  if (at < 0) {
    return null;
  }
  const to = action === 'top' ? 0 : action === 'up' ? at - 1 : at + 1;
  if (to < 0 || to >= rows.length || to === at) {
    return null;
  }
  return rows[to].position;
}

export interface DragItem {
  kind: 'header' | 'row' | 'other';
  height: number;
  /** Play-order position of a row. */
  position?: number;
}

/**
 * Where a dragged row lands: the play-order position of the row under its
 * centre after moving `dy` points; clamped to the first and last row.
 */
export function dragTarget(
  items: DragItem[],
  fromIndex: number,
  dy: number,
): number | null {
  const tops: number[] = [];
  let y = 0;
  for (const it of items) {
    tops.push(y);
    y += it.height;
  }
  const from = items[fromIndex];
  if (!from || from.kind !== 'row') {
    return null;
  }
  const centre = tops[fromIndex] + from.height / 2 + dy;
  let best: number | null = null;
  let bestDist = Infinity;
  items.forEach((it, i) => {
    if (it.kind !== 'row') {
      return;
    }
    if (centre >= tops[i] && centre < tops[i] + it.height) {
      best = it.position ?? null;
      bestDist = -1;
    } else if (bestDist >= 0) {
      const d = Math.min(
        Math.abs(centre - tops[i]),
        Math.abs(centre - (tops[i] + it.height)),
      );
      if (d < bestDist) {
        bestDist = d;
        best = it.position ?? null;
      }
    }
  });
  return best;
}
