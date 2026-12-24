import { NativeEventEmitter, NativeModules } from 'react-native';
import { FileMissing, StorageFull } from '../../domain/errors';
import type {
  ImportStorage,
  IncomingFile,
  IncomingFilesSource,
} from '../../domain/ports/ImportStorage';

interface NativeIncoming {
  takePending(): Promise<IncomingFile[]>;
  startAccess(id: string): Promise<void>;
  stopAccess(id: string): Promise<void>;
  release(ids: string[]): Promise<void>;
  copyIn(id: string, tempPath: string): Promise<void>;
  moveInto(tempPath: string, destPath: string, replace: boolean): Promise<void>;
  removeFile(path: string): Promise<void>;
}

function native(): NativeIncoming {
  const module = NativeModules.IncomingFiles as NativeIncoming | undefined;
  if (!module) {
    throw new FileMissing(
      'IncomingFiles',
      new Error('Native module not linked'),
    );
  }
  return module;
}

const clean = (files: IncomingFile[]): IncomingFile[] =>
  files.map(f => ({
    id: String(f.id),
    name: String(f.name),
    sizeBytes: Number(f.sizeBytes) || 0,
  }));

/** ImportStorage over the Swift IncomingFiles module (E02-REQ-41, 43). */
export class NativeImportStorage implements ImportStorage {
  startAccess(id: string) {
    return native().startAccess(id);
  }

  stopAccess(id: string) {
    return native().stopAccess(id);
  }

  async copyIn(id: string, tempPath: string) {
    try {
      await native().copyIn(id, tempPath);
    } catch (error) {
      throw (error as { code?: string })?.code === 'StorageFull'
        ? new StorageFull(error)
        : error;
    }
  }

  moveInto(tempPath: string, destPath: string, replace: boolean) {
    return native().moveInto(tempPath, destPath, replace);
  }

  remove(path: string) {
    return native().removeFile(path);
  }

  release(ids: string[]) {
    return native().release(ids);
  }
}

/** Received files as an event, plus the ones queued before JavaScript started (E02-REQ-42). */
export class NativeIncomingFiles implements IncomingFilesSource {
  async takePending() {
    return clean(await native().takePending());
  }

  subscribe(listener: (files: IncomingFile[]) => void) {
    const emitter = new NativeEventEmitter(NativeModules.IncomingFiles);
    const sub = emitter.addListener('incomingFiles', (files: unknown) =>
      listener(clean(files as IncomingFile[])),
    );
    return () => sub.remove();
  }
}
