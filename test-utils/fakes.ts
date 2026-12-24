import { UnplayableFile } from '../src/domain/errors';
import type {
  DirEntry,
  DirListing,
  FileStat,
  FileSystem,
} from '../src/domain/ports/FileSystem';
import type { TagData, TagReader } from '../src/domain/ports/TagReader';

type Node =
  | { kind: 'file'; sizeBytes: number; mtimeMs: number; notDownloaded: boolean }
  | { kind: 'dir' }
  | { kind: 'link'; target: string };

const parentOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf('/'), 0));
const nameOf = (p: string) => p.slice(p.lastIndexOf('/') + 1);

/** In-memory Documents folder, with links, hidden names and failing folders. */
export class FakeFileSystem implements FileSystem {
  nodes = new Map<string, Node>();
  failing = new Set<string>();
  /** Called on every statFile, to change a file mid-scan. */
  onStat?: (path: string) => void;

  addFile(
    path: string,
    opts: { size?: number; mtime?: number; notDownloaded?: boolean } = {},
  ) {
    this.ensureDirs(path);
    this.nodes.set(path, {
      kind: 'file',
      sizeBytes: opts.size ?? 1000,
      mtimeMs: opts.mtime ?? 1,
      notDownloaded: opts.notDownloaded ?? false,
    });
    return this;
  }

  addDir(path: string) {
    this.ensureDirs(path + '/x');
    return this;
  }

  addLink(path: string, target: string) {
    this.ensureDirs(path);
    this.nodes.set(path, { kind: 'link', target });
    return this;
  }

  remove(path: string) {
    for (const key of [...this.nodes.keys()]) {
      if (key === path || key.startsWith(path + '/')) {
        this.nodes.delete(key);
      }
    }
  }

  rename(from: string, to: string) {
    const node = this.nodes.get(from)!;
    this.nodes.delete(from);
    this.ensureDirs(to);
    this.nodes.set(to, node);
  }

  touch(path: string, size: number, mtime: number) {
    this.nodes.set(path, {
      kind: 'file',
      sizeBytes: size,
      mtimeMs: mtime,
      notDownloaded: false,
    });
  }

  private ensureDirs(path: string) {
    let dir = parentOf(path);
    while (dir) {
      if (!this.nodes.has(dir)) {
        this.nodes.set(dir, { kind: 'dir' });
      }
      dir = parentOf(dir);
    }
  }

  private resolveDir(path: string): string {
    let cur = '';
    for (const seg of path.split('/').filter(Boolean)) {
      const next = cur ? `${cur}/${seg}` : seg;
      const node = this.nodes.get(next);
      cur = node?.kind === 'link' ? node.target : next;
    }
    return cur;
  }

  async listDirectory(path: string): Promise<DirListing> {
    if (this.failing.has(path)) {
      throw new Error(`cannot list ${path}`);
    }
    const dir = this.resolveDir(path);
    const entries: DirEntry[] = [];
    for (const [p, node] of this.nodes) {
      if (p === '' || parentOf(p) !== dir || (dir === '' && p.includes('/'))) {
        continue;
      }
      if (node.kind === 'file') {
        entries.push({
          name: nameOf(p),
          kind: 'file',
          sizeBytes: node.sizeBytes,
          mtimeMs: node.mtimeMs,
          id: `file:${p}`,
          notDownloaded: node.notDownloaded,
        });
      } else {
        const target = node.kind === 'link' ? node.target : p;
        entries.push({
          name: nameOf(p),
          kind: 'dir',
          sizeBytes: 0,
          mtimeMs: 0,
          id: `dir:${this.resolveDir(target)}`,
          notDownloaded: false,
        });
      }
    }
    return { id: `dir:${dir}`, entries };
  }

  async statFile(path: string): Promise<FileStat | null> {
    this.onStat?.(path);
    const node = this.nodes.get(path);
    return node?.kind === 'file'
      ? { sizeBytes: node.sizeBytes, mtimeMs: node.mtimeMs }
      : null;
  }
}

export const tagsOf = (over: Partial<TagData> = {}): TagData => ({
  title: 'Title',
  artist: 'Artist',
  albumArtist: null,
  album: 'Album',
  trackNo: 1,
  discNo: null,
  genre: null,
  durationMs: 180000,
  artPath: null,
  ...over,
});

/** Tag reader with per-file tags or errors; unlisted files get default tags. */
export class FakeTagReader implements TagReader {
  tags = new Map<string, TagData | Error>();
  reads: string[] = [];
  onRead?: (trackId: string) => void;

  async readTags(trackId: string): Promise<TagData> {
    this.reads.push(trackId);
    this.onRead?.(trackId);
    const t = this.tags.get(trackId) ?? tagsOf();
    if (t instanceof Error) {
      throw t;
    }
    return t;
  }

  damage(trackId: string) {
    this.tags.set(trackId, new UnplayableFile(trackId));
  }
}
