import { Linking, NativeModules } from 'react-native';
import { FileMissing } from '../../domain/errors';
import type {
  DirEntry,
  DirListing,
  FileStat,
  FileSystem,
} from '../../domain/ports/FileSystem';

interface NativeFiles {
  getDocumentsPath(): Promise<string>;
  listDirectory(relativePath: string): Promise<DirListing>;
  statFile(relativePath: string): Promise<FileStat | null>;
}

function native(): NativeFiles {
  const module = NativeModules.TagReader as NativeFiles | undefined;
  if (!module) {
    throw new FileMissing('TagReader', new Error('Native module not linked'));
  }
  return module;
}

/** FileSystem port over the Swift module that also reads tags (AD-7, AD-8). */
export class NativeFileSystem implements FileSystem {
  async listDirectory(relativePath: string): Promise<DirListing> {
    const listing = await native().listDirectory(relativePath);
    return {
      id: String(listing.id),
      entries: listing.entries.map(
        (e): DirEntry => ({
          name: String(e.name),
          kind: e.kind,
          sizeBytes: Number(e.sizeBytes) || 0,
          mtimeMs: Number(e.mtimeMs) || 0,
          id: String(e.id),
          notDownloaded: e.notDownloaded === true,
        }),
      ),
    };
  }

  /** Absolute Documents folder, for building file URLs at play time (INV-2). */
  documentsPath(): Promise<string> {
    return native().getDocumentsPath();
  }

  async statFile(relativePath: string): Promise<FileStat | null> {
    return (await native().statFile(relativePath)) ?? null;
  }
}

/**
 * Opens the Files app at Sangeet's folder (REQ-23). Resolves false when iOS
 * refuses, so the screen can show the fallback note (REQ-24).
 */
export async function openFilesApp(): Promise<boolean> {
  try {
    const documents = await native().getDocumentsPath();
    await Linking.openURL(`shareddocuments://${documents}`);
    return true;
  } catch {
    return false;
  }
}
