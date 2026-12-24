import ReactTestRenderer, {
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';
import { SqliteRepositories } from '../src/adapters/db/SqliteRepositories';
import { ScanService } from '../src/domain/services/ScanService';
import { AppRoot } from '../src/ui/AppRoot';
import { FakeFileSystem, FakeTagReader } from '../test-utils/fakes';
import { NodeSqliteDriver } from '../test-utils/NodeSqliteDriver';

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: unknown }) => children,
}));
jest.mock('../src/app/services', () => ({ createAppServices: jest.fn() }));
jest.mock('../src/adapters/files/NativeFileSystem', () => ({
  NativeFileSystem: class {},
  openFilesApp: jest.fn().mockResolvedValue(true),
}));

const flush = () => new Promise<void>(r => setImmediate(r));

async function boot(fs: FakeFileSystem) {
  const store = new SqliteRepositories(new NodeSqliteDriver());
  await store.runMigrations();
  const scanner = new ScanService(fs, new FakeTagReader(), store);
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <AppRoot create={async () => ({ store, scanner })} />,
    );
    await flush();
  });
  const settle = () =>
    ReactTestRenderer.act(async () => {
      await flush();
      await flush();
    });
  return { tree, scanner, settle };
}

const has = (tree: Tree, id: string) =>
  tree.root.findAllByProps({ testID: id }).length > 0;

describe('first run end to end (E02-REQ-19, 21, 25, 26, 28)', () => {
  it('goes scanning, then the empty state for an empty folder', async () => {
    const { tree, settle } = await boot(new FakeFileSystem());
    await settle();
    expect(has(tree, 'empty-state')).toBe(true);
    expect(has(tree, 'scanning-screen')).toBe(false);
  });

  it('shows "No supported music found" for only unsupported files', async () => {
    const fs = new FakeFileSystem().addFile('a.ogg').addFile('b.wma');
    const { tree, settle } = await boot(fs);
    await settle();
    const all = JSON.stringify(tree.toJSON());
    expect(all).toContain('No supported music found');
    expect(all).toContain('Not supported: OGG, WMA, Opus');
  });

  it('lists 100 mp3 files, then returns to the empty state when all are deleted', async () => {
    const fs = new FakeFileSystem();
    for (let i = 0; i < 100; i += 1) {
      fs.addFile(`Album/song ${String(i).padStart(3, '0')}.mp3`);
    }
    const { tree, scanner, settle } = await boot(fs);
    await settle();
    expect(has(tree, 'library')).toBe(true);
    expect(has(tree, 'empty-state')).toBe(false);
    const rows = tree.root.findAll(n =>
      String(n.props.accessibilityLabel).startsWith('Title, Artist'),
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(scanner.getState().lastResult?.added).toBe(100);

    fs.remove('Album');
    await ReactTestRenderer.act(async () => {
      await scanner.requestScan();
    });
    await settle();
    expect(has(tree, 'empty-state')).toBe(true);
    expect(has(tree, 'library')).toBe(false);
  });

  it('shows a short message when the database cannot be opened', async () => {
    let tree!: Tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <AppRoot
          create={async () => {
            throw new Error('x');
          }}
        />,
      );
      await flush();
    });
    expect(JSON.stringify(tree.toJSON())).toContain(
      'could not open its library',
    );
  });
});
