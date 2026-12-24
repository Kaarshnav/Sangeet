import type { LibrarySong } from '../ports/LibraryStore';
import { foldTrackKey } from '../paths';
import { sortSongsByTitle } from './songs';

/** Folder tree built from track ids, which are paths under Documents (E03-REQ-39 to 41). */

export interface FolderNode {
  /** Folder names from Documents down; empty for the root. */
  path: string[];
  name: string;
  /** Songs directly in this folder, by title; unavailable ones included (greyed). */
  songs: LibrarySong[];
  /** Subfolders by name. */
  folders: FolderNode[];
  /** Available songs in this folder and everything below it. */
  availableCount: number;
}

export const ROOT_NAME = 'Sangeet';

export function buildFolderTree(songs: LibrarySong[], locale?: string) {
  type Draft = {
    name: string;
    path: string[];
    songs: LibrarySong[];
    kids: Map<string, Draft>;
  };
  const draft = (name: string, path: string[]): Draft => ({
    name,
    path,
    songs: [],
    kids: new Map(),
  });
  const root = draft(ROOT_NAME, []);
  for (const s of songs) {
    const parts = s.trackId.split('/');
    parts.pop();
    let at = root;
    for (const part of parts) {
      const key = foldTrackKey(part);
      let next = at.kids.get(key);
      if (!next) {
        next = draft(part, [...at.path, part]);
        at.kids.set(key, next);
      }
      at = next;
    }
    at.songs.push(s);
  }
  const collator = new Intl.Collator(locale);
  const finish = (d: Draft): FolderNode => {
    const folders = [...d.kids.values()]
      .map(finish)
      .sort(
        (a, b) =>
          collator.compare(a.name, b.name) || (a.name < b.name ? -1 : 1),
      );
    const own = sortSongsByTitle(d.songs, locale);
    return {
      path: d.path,
      name: d.name,
      songs: own,
      folders,
      availableCount:
        own.filter(s => s.available).length +
        folders.reduce((n, f) => n + f.availableCount, 0),
    };
  };
  return finish(root);
}

/** The folder's own songs, then each subfolder's songs in turn (E03-REQ-40). */
export function folderQueue(node: FolderNode): LibrarySong[] {
  const out: LibrarySong[] = [];
  const walk = (n: FolderNode) => {
    out.push(...n.songs);
    n.folders.forEach(walk);
  };
  walk(node);
  return out;
}

/** Deepest folder of `path` that still exists; the root when none does (E03-REQ-41). */
export function resolveFolder(root: FolderNode, path: string[]): FolderNode {
  let at = root;
  for (const name of path) {
    const key = foldTrackKey(name);
    const next = at.folders.find(f => foldTrackKey(f.name) === key);
    if (!next) {
      break;
    }
    at = next;
  }
  return at;
}

export const songCountLabel = (n: number) =>
  `${n} ${n === 1 ? 'song' : 'songs'}`;
