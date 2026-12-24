import ReactTestRenderer, {
  type ReactTestInstance,
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';
import { SqliteRepositories } from '../src/adapters/db/SqliteRepositories';
import { ImportService } from '../src/domain/services/ImportService';
import { ScanService } from '../src/domain/services/ScanService';
import { AppRoot } from '../src/ui/AppRoot';
import {
  FakeFileSystem,
  FakeImportStorage,
  FakeIncomingSource,
  FakeTagReader,
  incoming,
} from '../test-utils/fakes';
import { NodeSqliteDriver } from '../test-utils/NodeSqliteDriver';

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: unknown }) => children,
}));
jest.mock('../src/app/services', () => ({ createAppServices: jest.fn() }));
jest.mock('../src/adapters/files/NativeFileSystem', () => ({
  NativeFileSystem: class {},
  openFilesApp: jest.fn().mockResolvedValue(true),
}));

const mounted: Tree[] = [];
afterEach(() => {
  // Unmount so the toast timer and scans stop with the test.
  mounted.splice(0).forEach(t => ReactTestRenderer.act(() => t.unmount()));
});

const flush = () => new Promise<void>(r => setImmediate(r));
const settle = () =>
  ReactTestRenderer.act(async () => {
    await flush();
    await flush();
    await flush();
  });

async function boot(opts: { existing?: string[]; pending?: string[] } = {}) {
  const fs = new FakeFileSystem();
  (opts.existing ?? []).forEach(n => fs.addFile(n, { size: 111 }));
  const storage = new FakeImportStorage(fs);
  const source = new FakeIncomingSource();
  source.pending = incoming(...(opts.pending ?? []));
  const store = new SqliteRepositories(new NodeSqliteDriver());
  await store.runMigrations();
  const scanner = new ScanService(fs, new FakeTagReader(), store);
  const importer = new ImportService(fs, storage);
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <AppRoot
        create={async () => ({ store, scanner, importer, incoming: source })}
      />,
    );
    await flush();
  });
  mounted.push(tree);
  await settle();
  return { tree, fs, storage, source, scanner };
}

const text = (tree: Tree) => JSON.stringify(tree.toJSON());
const has = (tree: Tree, id: string) =>
  tree.root.findAllByProps({ testID: id }).length > 0;
const button = (tree: Tree, label: string): ReactTestInstance =>
  tree.root.findAll(
    n =>
      n.props.accessibilityRole === 'button' &&
      n.props.accessibilityLabel === label,
  )[0];
const press = async (tree: Tree, label: string) => {
  const b = button(tree, label);
  expect(b).toBeDefined();
  await ReactTestRenderer.act(async () => {
    b.props.onPress();
  });
  await settle();
};
const send = async (source: FakeIncomingSource, ...names: string[]) => {
  await ReactTestRenderer.act(async () => {
    source.push(incoming(...names));
  });
  await settle();
};
const rootFiles = (fs: FakeFileSystem) =>
  [...fs.nodes.keys()].filter(k => !k.includes('/')).sort();

describe('import sheet (E02-REQ-29 to 31)', () => {
  it('shows the sheet, Add copies, toasts and the library shows the songs', async () => {
    const { tree, source, fs, scanner } = await boot();
    await send(source, 'a.mp3', 'b.m4a', 'c.flac');
    expect(text(tree)).toContain('Add 3 songs to Sangeet?');
    expect(text(tree)).toContain('From AirDrop or Files.');
    await press(tree, 'Add 3 songs');
    expect(rootFiles(fs)).toEqual(['a.mp3', 'b.m4a', 'c.flac']);
    expect(has(tree, 'import-sheet')).toBe(false);
    expect(text(tree)).toContain('Added 3 songs');
    expect(has(tree, 'import-toast')).toBe(true);
    expect(has(tree, 'library')).toBe(true);
    expect(scanner.getState().lastResult?.added).toBe(3);
  });

  it('Cancel copies nothing', async () => {
    const { tree, source, fs } = await boot();
    await send(source, 'a.mp3');
    await press(tree, 'Cancel');
    expect(rootFiles(fs)).toEqual([]);
    expect(has(tree, 'import-sheet')).toBe(false);
  });

  it('keeps 44pt buttons and keeps focus in a modal sheet (E02-REQ-44)', async () => {
    const { tree, source } = await boot();
    await send(source, 'a.mp3');
    expect(
      tree.root.findByProps({ testID: 'import-sheet' }).props
        .accessibilityViewIsModal,
    ).toBe(true);
    const flat = (s: unknown): Record<string, number> =>
      Object.assign({}, ...[s].flat(Infinity).filter(Boolean));
    const add = button(tree, 'Add 1 song');
    expect(flat(add.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(
      tree.root.findAllByProps({ accessibilityRole: 'header' }).length,
    ).toBeGreaterThan(0);
  });
});

describe('duplicates in the sheet (E02-REQ-32 to 36)', () => {
  it('asks per duplicate, Keep both adds a suffix', async () => {
    const { tree, source, fs } = await boot({ existing: ['Song one.mp3'] });
    await send(source, 'Song one.mp3');
    expect(text(tree)).toContain('Add 1 song to Sangeet?');
    await press(tree, 'Add 1 song');
    expect(text(tree)).toContain('“Song one.mp3” is already in Sangeet');
    expect(text(tree)).toContain('What would you like to do?');
    await press(tree, 'Keep both');
    expect(rootFiles(fs)).toEqual(['Song one 2.mp3', 'Song one.mp3']);
  });

  it('Replace overwrites after the choice', async () => {
    const { tree, source, fs } = await boot({ existing: ['a.mp3'] });
    await send(source, 'a.mp3');
    await press(tree, 'Add 1 song');
    await press(tree, 'Replace');
    expect((await fs.statFile('a.mp3'))?.sizeBytes).toBe(5000);
  });

  it('"Do this for all 2 duplicates" applies Skip to both without asking again', async () => {
    const { tree, source, fs } = await boot({ existing: ['a.mp3', 'b.mp3'] });
    await send(source, 'a.mp3', 'b.mp3', 'new.mp3');
    await press(tree, 'Add 3 songs');
    const box = tree.root.findAll(
      n => n.props.accessibilityRole === 'checkbox',
    )[0];
    expect(box.props.accessibilityLabel).toBe('Do this for all 2 duplicates');
    await ReactTestRenderer.act(async () => {
      box.props.onPress();
    });
    await press(tree, 'Skip');
    expect(text(tree)).not.toContain('is already in Sangeet');
    expect(rootFiles(fs)).toEqual(['a.mp3', 'b.mp3', 'new.mp3']);
    expect((await fs.statFile('a.mp3'))?.sizeBytes).toBe(111);
    expect(text(tree)).toContain('Added 1 song. 2 skipped');
  });

  it('asks the second duplicate separately without the tick', async () => {
    const { tree, source } = await boot({ existing: ['a.mp3', 'b.mp3'] });
    await send(source, 'a.mp3', 'b.mp3');
    await press(tree, 'Add 2 songs');
    await press(tree, 'Skip');
    expect(text(tree)).toContain('“b.mp3” is already in Sangeet');
  });
});

describe('duplicate sheet wording and "all" count (E02-REQ-35, 44)', () => {
  it('counts only unanswered duplicates and shows the contract hints', async () => {
    const { tree, source } = await boot({
      existing: ['a.mp3', 'b.mp3', 'c.mp3'],
    });
    await send(source, 'a.mp3', 'b.mp3', 'c.mp3');
    await press(tree, 'Add 3 songs');
    const label = () =>
      tree.root.findAll(n => n.props.accessibilityRole === 'checkbox')[0]?.props
        .accessibilityLabel;
    expect(label()).toBe('Do this for all 3 duplicates');
    expect(text(tree)).toContain('Recommended, adds “a 2.mp3”');
    expect(text(tree)).toContain(
      'Overwrites; playlists and favourites keep working',
    );
    await press(tree, 'Keep both');
    expect(label()).toBe('Do this for all 2 duplicates');
    await press(tree, 'Skip');
    expect(label()).toBeUndefined();
  });

  it('scrolls the whole duplicate step', async () => {
    const { tree, source } = await boot({ existing: ['a.mp3'] });
    await send(source, 'a.mp3');
    await press(tree, 'Add 1 song');
    expect(has(tree, 'import-scroll')).toBe(true);
  });
});

describe('unsupported files (E02-REQ-37 to 39)', () => {
  it('marks the .ogg, copies the rest, reports skipped', async () => {
    const { tree, source, fs } = await boot();
    await send(source, 'a.mp3', 'b.mp3', 'c.ogg');
    expect(text(tree)).toContain('Add 2 songs to Sangeet?');
    expect(text(tree)).toContain('1 file can’t be added.');
    expect(text(tree)).toContain(
      'Not supported. Sangeet plays MP3, M4A and FLAC.',
    );
    await press(tree, 'Add 2 songs');
    expect(rootFiles(fs)).toEqual(['a.mp3', 'b.mp3']);
    expect(text(tree)).toContain('Added 2 songs. 1 skipped');
  });

  it('shows an OK-only sheet when nothing can be added', async () => {
    const { tree, source, fs } = await boot();
    await send(source, 'a.ogg', 'b.wma');
    expect(text(tree)).toContain('None of these files can be added.');
    expect(button(tree, 'OK')).toBeDefined();
    expect(button(tree, 'Cancel')).toBeUndefined();
    await press(tree, 'OK');
    expect(has(tree, 'import-sheet')).toBe(false);
    expect(rootFiles(fs)).toEqual([]);
  });
});

describe('errors, cold start, queue (E02-REQ-41, 42)', () => {
  it('storage full shows an error sheet and no partial file', async () => {
    const { tree, source, fs, storage } = await boot();
    storage.failing.set('id:b.mp3', 'full');
    await send(source, 'a.mp3', 'b.mp3');
    await press(tree, 'Add 2 songs');
    expect(text(tree)).toContain('Your iPhone is full.');
    expect(rootFiles(fs)).toEqual(['a.mp3']);
    await press(tree, 'OK');
    expect(has(tree, 'import-sheet')).toBe(false);
  });

  it('imports files queued before launch, then shows the library', async () => {
    const { tree, fs } = await boot({ pending: ['a.mp3'] });
    expect(text(tree)).toContain('Add 1 song to Sangeet?');
    expect(has(tree, 'empty-state')).toBe(true);
    await press(tree, 'Add 1 song');
    expect(rootFiles(fs)).toEqual(['a.mp3']);
    expect(has(tree, 'library')).toBe(true);
  });

  it('shows a batch that arrives meanwhile after the current one ends', async () => {
    const { tree, source } = await boot();
    await send(source, 'a.mp3');
    await send(source, 'b.mp3', 'c.mp3');
    expect(text(tree)).toContain('Add 1 song to Sangeet?');
    await press(tree, 'Cancel');
    expect(text(tree)).toContain('Add 2 songs to Sangeet?');
  });
});
