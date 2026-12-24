import { SUPPORTED_AUDIO_EXTENSIONS } from '../constants';
import { StorageFull } from '../errors';
import { foldTrackKey } from '../paths';
import type { FileSystem } from '../ports/FileSystem';
import type { ImportStorage, IncomingFile } from '../ports/ImportStorage';

export type DuplicateChoice = 'keep-both' | 'replace' | 'skip';

export interface PlanItem {
  file: IncomingFile;
  supported: boolean;
  /** The name already exists in Documents or earlier in this batch (E02-REQ-32). */
  duplicate: boolean;
  /** The name Keep both would use, shown in the sheet (E02-REQ-33). */
  keepBothName?: string;
}

export interface ImportPlan {
  items: PlanItem[];
  /** Files that can be added, duplicates included. */
  supportedCount: number;
  unsupportedCount: number;
  duplicateCount: number;
}

export interface DuplicateChoices {
  /** Set by "Do this for all N duplicates" (E02-REQ-35). */
  all?: DuplicateChoice;
  /** By file id. A duplicate without a choice is skipped, never overwritten (E02-REQ-36). */
  perFile?: Record<string, DuplicateChoice>;
}

export interface ImportProgress {
  done: number;
  total: number;
}

export interface ImportResult {
  added: number;
  /** Unsupported files and duplicates the listener skipped (E02-REQ-38). */
  skipped: number;
  /** Files that could not be copied for a reason other than storage. */
  failed: number;
  /** Supported files never tried because storage ran out. */
  unprocessed: number;
  storageFull: boolean;
}

export const NOT_SUPPORTED_NOTE =
  'Not supported. Sangeet plays MP3, M4A and FLAC.';
export const NONE_ADDABLE = 'None of these files can be added.';

const TEMP_PREFIX = '.sangeet-import-';

export function isSupportedName(name: string): boolean {
  if (name.startsWith('.')) {
    return false; // The scan hides dot-files, so they could never be listed (E02-REQ-05).
  }
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
  return (SUPPORTED_AUDIO_EXTENSIONS as readonly string[]).includes(ext);
}

/** "Song one.mp3" with 2 gives "Song one 2.mp3" (E02-REQ-33). */
export function withSuffix(name: string, n: number): string {
  const dot = name.lastIndexOf('.');
  return dot > 0
    ? `${name.slice(0, dot)} ${n}${name.slice(dot)}`
    : `${name} ${n}`;
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export function songsPhrase(n: number): string {
  return plural(n, 'song', 'songs');
}

/** The toast or result line: "Added 2 songs. 1 skipped" (E02-REQ-30, 38). */
export function resultMessage(result: ImportResult): string {
  if (result.storageFull) {
    const left = result.failed + result.unprocessed;
    const rest = left > 0 ? ` ${left} weren't added.` : '';
    const head =
      result.added > 0
        ? `Your iPhone is full. Added ${songsPhrase(
            result.added,
          )} before it ran out.`
        : 'Your iPhone is full. No songs were added.';
    return head + rest;
  }
  let text =
    result.added > 0
      ? `Added ${songsPhrase(result.added)}`
      : 'No songs were added';
  if (result.skipped > 0) {
    text += `. ${result.skipped} skipped`;
  }
  if (result.failed > 0) {
    text += `. ${plural(result.failed, 'file', 'files')} couldn't be copied`;
  }
  return text;
}

/** Imports received files into the Documents root (E02-REQ-29 to 43). */
export class ImportService {
  private counter = 0;

  constructor(
    private readonly fs: FileSystem,
    private readonly storage: ImportStorage,
  ) {}

  /** Marks each file supported and duplicate or not. Copies nothing. */
  async classify(files: IncomingFile[]): Promise<ImportPlan> {
    const taken = new Set((await this.takenNames()).keys());
    const items = files.map((file): PlanItem => {
      const supported = isSupportedName(file.name);
      const key = foldTrackKey(file.name);
      const duplicate = supported && taken.has(key);
      let keepBothName: string | undefined;
      if (duplicate) {
        let n = 2;
        while (taken.has(foldTrackKey(withSuffix(file.name, n)))) {
          n += 1;
        }
        keepBothName = withSuffix(file.name.normalize('NFC'), n);
        taken.add(foldTrackKey(keepBothName));
      }
      if (supported) {
        taken.add(key);
      }
      return { file, supported, duplicate, keepBothName };
    });
    const supportedCount = items.filter(i => i.supported).length;
    return {
      items,
      supportedCount,
      unsupportedCount: items.length - supportedCount,
      duplicateCount: items.filter(i => i.duplicate).length,
    };
  }

  /** Copies the plan's supported files one at a time, reporting progress. */
  async run(
    plan: ImportPlan,
    choices: DuplicateChoices = {},
    onProgress: (p: ImportProgress) => void = () => {},
  ): Promise<ImportResult> {
    const result: ImportResult = {
      added: 0,
      skipped: plan.unsupportedCount,
      failed: 0,
      unprocessed: 0,
      storageFull: false,
    };
    const todo = plan.items.filter(i => i.supported);
    const taken = await this.takenNames();
    /** Names this batch created: a later file with the same name is never a Replace. */
    const fromBatch = new Set<string>();
    /** Files that are done with: added, skipped by choice, or unsupported. */
    const settled = plan.items.filter(i => !i.supported).map(i => i.file);
    onProgress({ done: 0, total: todo.length });

    for (let index = 0; index < todo.length; index += 1) {
      const item = todo[index];
      const key = foldTrackKey(item.file.name);
      // Re-check at copy time: a name may have appeared since classification.
      const existing = taken.get(key);
      const exists = existing !== undefined;
      const choice: DuplicateChoice =
        exists || item.duplicate
          ? choices.perFile?.[item.file.id] ?? choices.all ?? 'skip'
          : 'keep-both';
      if (choice === 'skip') {
        result.skipped += 1;
        settled.push(item.file);
      } else {
        const outcome = await this.copyOne(
          item.file,
          choice === 'replace' && existing === 'file' && !fromBatch.has(key),
          exists,
          taken,
        );
        if (outcome === 'ok') {
          result.added += 1;
          settled.push(item.file);
          fromBatch.add(key);
        } else if (outcome === 'full') {
          result.storageFull = true;
          result.unprocessed = todo.length - index;
          break;
        } else {
          result.failed += 1;
        }
      }
      onProgress({ done: index + 1, total: todo.length });
    }
    // Failed and unreached files stay where iOS put them; only finished ones are released.
    await this.releaseFiles(settled);
    return result;
  }

  /** Listener cancelled: nothing is copied, received files are released. */
  async cancel(plan: ImportPlan): Promise<void> {
    await this.releaseFiles(plan.items.map(i => i.file));
  }

  async releaseFiles(files: IncomingFile[]): Promise<void> {
    await this.storage.release(files.map(f => f.id)).catch(() => {});
  }

  private async copyOne(
    file: IncomingFile,
    replace: boolean,
    exists: boolean,
    taken: Map<string, string>,
  ): Promise<'ok' | 'full' | 'failed'> {
    let name = file.name.normalize('NFC');
    if (exists && !replace) {
      let n = 2;
      while (taken.has(foldTrackKey(withSuffix(name, n)))) {
        n += 1;
      }
      name = withSuffix(name, n);
    }
    const temp = `${TEMP_PREFIX}${Date.now().toString(36)}-${this
      .counter++}.part`;
    let scoped = false;
    try {
      await this.storage.startAccess(file.id);
      scoped = true;
      await this.storage.copyIn(file.id, temp);
      await this.storage.moveInto(temp, name, replace);
      taken.set(foldTrackKey(name), 'file');
      return 'ok';
    } catch (error) {
      await this.storage.remove(temp).catch(() => {});
      return error instanceof StorageFull ? 'full' : 'failed';
    } finally {
      if (scoped) {
        await this.storage.stopAccess(file.id).catch(() => {});
      }
    }
  }

  /** Folded names in the Documents root, folders included. */
  private async takenNames(): Promise<Map<string, string>> {
    const listing = await this.fs.listDirectory('');
    return new Map(
      listing.entries
        .filter(e => !e.name.startsWith(TEMP_PREFIX))
        .map(e => [foldTrackKey(e.name), e.kind] as [string, string]),
    );
  }
}
