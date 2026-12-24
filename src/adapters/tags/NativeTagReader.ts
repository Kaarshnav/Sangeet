import { NativeModules } from 'react-native';
import { AppError, FileMissing, UnplayableFile } from '../../domain/errors';
import { normalizeRelativePath } from '../../domain/paths';
import { parseTrackNumber } from '../../domain/tags';
import type { TagData, TagReader } from '../../domain/ports/TagReader';

interface NativeTagResult {
  title?: string;
  artist?: string;
  albumArtist?: string;
  album?: string;
  genre?: string;
  trackNo?: number | string;
  discNo?: number | string;
  year?: number | string;
  durationMs: number;
  tagDurationMs?: number;
  artPath?: string;
}

export interface NativeAudioFile {
  /** Relative to Documents, NFC. */
  path: string;
  size: number;
  mtimeMs: number;
}

interface NativeTagReaderModule {
  getDocumentsPath(): Promise<string>;
  listAudioFiles(maxDepth: number): Promise<NativeAudioFile[]>;
  readTags(relativePath: string): Promise<NativeTagResult>;
  memoryFootprintBytes(): Promise<number>;
  clearArtCache(): Promise<void>;
}

function native(): NativeTagReaderModule {
  const module = NativeModules.TagReader as NativeTagReaderModule | undefined;
  if (!module) {
    throw new UnplayableFile(
      'TagReader',
      'Native TagReader module is not linked',
    );
  }
  return module;
}

/** TagReader port over the Swift/TagLib module (AD-8). */
export class NativeTagReader implements TagReader {
  async readTags(trackId: string): Promise<TagData> {
    let id = trackId;
    try {
      id = normalizeRelativePath(trackId);
      const r = await native().readTags(id);
      return {
        title: r.title ?? null,
        artist: r.artist ?? null,
        albumArtist: r.albumArtist ?? null,
        album: r.album ?? null,
        trackNo: parseTrackNumber(r.trackNo),
        discNo: parseTrackNumber(r.discNo),
        genre: r.genre ?? null,
        ...(parseTrackNumber(r.year) ? { year: parseTrackNumber(r.year) } : {}),
        durationMs: Number.isFinite(r.durationMs)
          ? Math.round(r.durationMs)
          : 0,
        artPath: r.artPath ?? null,
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      const code = (error as { code?: string } | null)?.code;
      if (code === 'FileMissing') {
        throw new FileMissing(id, error);
      }
      throw new UnplayableFile(id, 'Tags could not be read', error);
    }
  }
}

/** Spike-only helpers (S0.3, S0.4). The real scan belongs to epic 2. */
export const spikeNative = {
  documentsPath: () => native().getDocumentsPath(),
  listAudioFiles: (maxDepth: number) => native().listAudioFiles(maxDepth),
  memoryFootprintBytes: () => native().memoryFootprintBytes(),
  clearArtCache: () => native().clearArtCache(),
};
