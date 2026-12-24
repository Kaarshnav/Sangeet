import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import {
  buildFolderTree,
  folderQueue,
  resolveFolder,
} from '../src/domain/services/folders';

const song = (id: string, over: Partial<LibrarySong> = {}): LibrarySong => ({
  trackId: id,
  title: id.split('/').pop()!.replace('.mp3', ''),
  artist: 'A',
  album: 'B',
  durationMs: 1000,
  artPath: null,
  available: true,
  ...over,
});

describe('folder tree (E03-REQ-39)', () => {
  it('counts available songs recursively and skips unavailable ones', () => {
    const root = buildFolderTree([
      song('top.mp3'),
      song('Rock/a.mp3'),
      song('Rock/Deep/Deeper/b.mp3'),
      song('Rock/Deep/c.mp3', { available: false }),
      song('Gone/d.mp3', { available: false }),
    ]);
    expect(root.availableCount).toBe(3);
    expect(root.folders.map(f => [f.name, f.availableCount])).toEqual([
      ['Gone', 0],
      ['Rock', 2],
    ]);
    const deep = resolveFolder(root, ['Rock', 'Deep']);
    expect(deep.availableCount).toBe(1);
    expect(deep.songs).toHaveLength(1);
    expect(deep.folders[0].name).toBe('Deeper');
  });

  it('builds a 2,000-song folder', () => {
    const many = Array.from({ length: 2000 }, (_, i) => song(`Big/s${i}.mp3`));
    const root = buildFolderTree(many);
    expect(root.folders[0].songs).toHaveLength(2000);
    expect(root.availableCount).toBe(2000);
  });
});

describe('folder queue (E03-REQ-40)', () => {
  it('lists own songs by title, then each subfolder by name', () => {
    const root = buildFolderTree([
      song('F/z.mp3'),
      song('F/a.mp3'),
      song('F/Two/y.mp3'),
      song('F/One/x.mp3'),
      song('F/One/w.mp3'),
    ]);
    expect(folderQueue(resolveFolder(root, ['F'])).map(s => s.trackId)).toEqual(
      ['F/a.mp3', 'F/z.mp3', 'F/One/w.mp3', 'F/One/x.mp3', 'F/Two/y.mp3'],
    );
  });
});

describe('removed folder (E03-REQ-41)', () => {
  it('falls back to the nearest existing parent, then the root', () => {
    const root = buildFolderTree([song('A/B/s.mp3'), song('A/t.mp3')]);
    expect(resolveFolder(root, ['A', 'B', 'C']).path).toEqual(['A', 'B']);
    expect(resolveFolder(root, ['A', 'X', 'C']).path).toEqual(['A']);
    expect(resolveFolder(root, ['Q']).path).toEqual([]);
    const after = buildFolderTree([song('A/t.mp3')]);
    expect(resolveFolder(after, ['A', 'B']).path).toEqual(['A']);
  });
});

describe('case-only folder variants', () => {
  it('merges Rock and rock into one folder with the first spelling', () => {
    const root = buildFolderTree([song('Rock/a.mp3'), song('rock/b.mp3')]);
    expect(root.folders).toHaveLength(1);
    expect(root.folders[0].name).toBe('Rock');
    expect(root.folders[0].availableCount).toBe(2);
    expect(resolveFolder(root, ['ROCK']).path).toEqual(['Rock']);
  });
});
