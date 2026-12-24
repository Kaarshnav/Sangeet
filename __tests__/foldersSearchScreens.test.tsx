import ReactTestRenderer, {
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';
import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import type { ScanState } from '../src/domain/services/ScanService';
import { AppShell } from '../src/ui/shell/AppShell';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, fontScale: 1, scale: 3 }),
}));

const scan: ScanState = {
  phase: 'idle',
  hasCompleted: true,
  showProgress: false,
  progress: { done: 0, total: 0 },
  unsupportedFormats: [],
  libraryVersion: 0,
  lastResult: null,
  error: null,
};

const song = (id: string, over: Partial<LibrarySong> = {}): LibrarySong => ({
  trackId: `${id}.mp3`,
  title: id.split('/').pop()!,
  artist: 'Artist',
  album: 'Album',
  durationMs: 60000,
  artPath: null,
  available: true,
  ...over,
});

const mounted: Tree[] = [];
afterEach(() => {
  jest.useRealTimers();
  ReactTestRenderer.act(() => mounted.splice(0).forEach(t => t.unmount()));
});

async function mount(songs: LibrarySong[], store = new NowPlayingStore()) {
  let tree!: Tree;
  const props = (s: LibrarySong[]) => ({
    songs: s,
    scan,
    nowPlaying: store,
    onRescan: jest.fn(),
    onOpenFiles: jest.fn(),
  });
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<AppShell {...props(songs)} />);
  });
  // These suites test the Library: start there (the app itself opens on Home).
  await ReactTestRenderer.act(async () => {
    tree.root
      .findAll(
        n =>
          n.props.testID === 'tab-library' &&
          typeof n.props.onPress === 'function',
      )[0]
      .props.onPress();
  });
  mounted.push(tree);
  const update = (s: LibrarySong[]) =>
    ReactTestRenderer.act(async () => {
      tree.update(<AppShell {...props(s)} />);
    });
  return { tree, store, update };
}

const host = (tree: Tree, id: string) =>
  tree.root.findAll(n => n.props.testID === id && typeof n.type === 'string');
const pressables = (tree: Tree, id: string) =>
  tree.root.findAll(
    n => n.props.testID === id && typeof n.props.onPress === 'function',
  );
const press = (tree: Tree, id: string, at = 0) =>
  ReactTestRenderer.act(() => {
    pressables(tree, id)[at].props.onPress();
  });
const text = (node: ReactTestRenderer.ReactTestInstance): string =>
  node
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.flat().join(''))
    .join('|');
const labels = (tree: Tree, id: string) =>
  pressables(tree, id).map(n => n.props.accessibilityLabel as string);

const openFolders = (tree: Tree) => press(tree, 'segment-folders');
const openFolder = async (tree: Tree, name: string) => {
  const at = labels(tree, 'folder-row').findIndex(l =>
    l.startsWith(`${name},`),
  );
  await press(tree, 'folder-row', at);
};

const tree3 = [
  song('Rock/b-song'),
  song('Rock/a-song'),
  song('Rock/Deep/Deeper/z-song'),
  song('Rock/Deep/c-song'),
  song('Rock/Alpha/y-song'),
  song('Gone/x-song', { available: false }),
];

describe('Folders (E03-REQ-39 to 41)', () => {
  it('shows folders with song counts and opens them with back', async () => {
    const { tree } = await mount(tree3);
    await openFolders(tree);
    expect(labels(tree, 'folder-row')).toEqual([
      'Gone, 0 songs, folder',
      'Rock, 5 songs, folder',
    ]);
    expect(text(host(tree, 'folder-count')[0])).toBe('5 songs');
    expect(host(tree, 'folder-back')).toHaveLength(0);
    await openFolder(tree, 'Rock');
    expect(labels(tree, 'folder-row')).toEqual([
      'Alpha, 1 song, folder',
      'Deep, 2 songs, folder',
    ]);
    expect(text(host(tree, 'folder-title')[0])).toBe('Rock');
    await openFolder(tree, 'Deep');
    await openFolder(tree, 'Deeper');
    expect(labels(tree, 'folder-row')).toEqual([]);
    await press(tree, 'folder-back');
    await press(tree, 'folder-back');
    await press(tree, 'folder-back');
    expect(host(tree, 'folder-back')).toHaveLength(0);
    expect(text(host(tree, 'folder-title')[0])).toBe('All folders');
  });

  it('leaves an unavailable song out of the count and lists a big folder', async () => {
    const big = Array.from({ length: 2000 }, (_, i) => song(`Big/s${i}`));
    const { tree } = await mount([
      ...big,
      song('Big/missing', { available: false }),
    ]);
    await openFolders(tree);
    await openFolder(tree, 'Big');
    expect(text(host(tree, 'folder-count')[0])).toBe('2000 songs');
    expect(host(tree, 'song-row').length).toBeGreaterThan(0);
  });

  it('queues the folder songs then subfolder songs on tap, without audio', async () => {
    const { tree, store } = await mount(tree3);
    await openFolders(tree);
    await openFolder(tree, 'Rock');
    const at = labels(tree, 'song-row').findIndex(l => l.startsWith('b-song'));
    // The Folders pane is the only one with these rows after it opened a folder.
    const rows = pressables(tree, 'song-row').filter(r =>
      r.props.accessibilityLabel.startsWith('b-song'),
    );
    expect(at).toBeGreaterThanOrEqual(0);
    await ReactTestRenderer.act(async () =>
      rows[rows.length - 1].props.onPress(),
    );
    expect(store.getState().queue).toEqual([
      'Rock/a-song.mp3',
      'Rock/b-song.mp3',
      'Rock/Alpha/y-song.mp3',
      'Rock/Deep/c-song.mp3',
      'Rock/Deep/Deeper/z-song.mp3',
    ]);
    expect(store.getState().currentId).toBe('Rock/b-song.mp3');
  });

  it('skips unavailable songs in the queue', async () => {
    const { tree, store } = await mount([
      song('F/a'),
      song('F/b', { available: false }),
      song('F/c'),
    ]);
    await openFolders(tree);
    await openFolder(tree, 'F');
    const rows = pressables(tree, 'song-row').filter(r =>
      r.props.accessibilityLabel.startsWith('c,'),
    );
    await ReactTestRenderer.act(async () =>
      rows[rows.length - 1].props.onPress(),
    );
    expect(store.getState().queue).toEqual(['F/a.mp3', 'F/c.mp3']);
  });

  it('returns to the nearest parent when the open folder is removed', async () => {
    const { tree, update } = await mount(tree3);
    await openFolders(tree);
    await openFolder(tree, 'Rock');
    await openFolder(tree, 'Deep');
    await openFolder(tree, 'Deeper');
    await update(tree3.filter(s => !s.trackId.includes('Deeper')));
    expect(text(host(tree, 'folder-title')[0])).toBe('Deep');
    await update(tree3.filter(s => !s.trackId.startsWith('Rock')));
    expect(text(host(tree, 'folder-title')[0])).toBe('All folders');
  });
});

const type = async (tree: Tree, value: string) => {
  await ReactTestRenderer.act(async () => {
    host(tree, 'search-input')[0].props.onChangeText(value);
  });
};
const wait = (ms: number) =>
  ReactTestRenderer.act(async () => {
    jest.advanceTimersByTime(ms);
  });
const searchPane = (tree: Tree) => host(tree, 'search')[0];
const resultLabels = (tree: Tree) =>
  searchPane(tree)
    .findAll(
      n =>
        ['song-row', 'album-result', 'artist-result'].includes(
          n.props.testID,
        ) && typeof n.props.onPress === 'function',
    )
    .map(n => n.props.accessibilityLabel as string)
    .filter(Boolean);
const inSearch = async (songs: LibrarySong[]) => {
  const m = await mount(songs);
  await press(m.tree, 'tab-search');
  return m;
};

describe('Search (E03-REQ-42 to 46)', () => {
  it('shows the hint with an empty field', async () => {
    const { tree } = await inSearch([song('a')]);
    expect(text(host(tree, 'search-hint')[0])).toBe(
      'Search your songs, albums and artists.',
    );
  });

  it('updates once after the last keystroke, within 300 ms', async () => {
    jest.useFakeTimers();
    const { tree } = await inSearch([song('Beat It'), song('Other')]);
    await type(tree, 'b');
    await wait(100);
    await type(tree, 'be');
    await wait(100);
    await type(tree, 'bea');
    await wait(149);
    expect(host(tree, 'search-hint')).toHaveLength(1);
    await wait(1);
    expect(host(tree, 'search-hint')).toHaveLength(0);
    expect(resultLabels(tree).some(l => l.startsWith('Song: Beat It'))).toBe(
      true,
    );
    expect(resultLabels(tree).some(l => l.startsWith('Song: Other'))).toBe(
      false,
    );
  });

  it('matches ignoring case and accents', async () => {
    jest.useFakeTimers();
    const { tree } = await inSearch([song('Café')]);
    await type(tree, 'cafe');
    await wait(300);
    expect(resultLabels(tree).some(l => l.startsWith('Song: Café'))).toBe(true);
  });

  it('shows No results and the hint line', async () => {
    jest.useFakeTimers();
    const { tree } = await inSearch([song('a')]);
    await type(tree, 'zzzz');
    await wait(300);
    expect(text(host(tree, 'search-empty')[0])).toBe(
      'No results|Try a different song, album or artist.',
    );
  });

  it('queues the song results on a song tap and opens album and artist pages', async () => {
    jest.useFakeTimers();
    const { tree, store } = await inSearch([
      song('Moon A', { artist: 'Moonlight', album: 'Moon Album' }),
      song('Moon B', { artist: 'Moonlight', album: 'Moon Album' }),
      song('Sun'),
    ]);
    await type(tree, 'moon');
    await wait(300);
    const l = resultLabels(tree);
    expect(l).toEqual([
      'Song: Moon A, Moonlight, 1 minute',
      'Album: Moon Album, Moonlight, opens album',
      'Song: Moon B, Moonlight, 1 minute',
      'Artist: Moonlight, 2 songs, opens artist',
    ]);
    await ReactTestRenderer.act(async () => {
      searchPane(tree)
        .findAll(
          n =>
            n.props.testID === 'song-row' &&
            typeof n.props.onPress === 'function',
        )[1]
        .props.onPress();
    });
    expect(store.getState().queue).toEqual(['Moon A.mp3', 'Moon B.mp3']);
    expect(store.getState().currentId).toBe('Moon B.mp3');

    await ReactTestRenderer.act(async () => {
      searchPane(tree)
        .findAll(n => n.props.testID === 'album-result' && !!n.props.onPress)[0]
        .props.onPress();
    });
    expect(host(tree, 'album-page')).toHaveLength(1);
    expect(
      tree.root.findAll(n => n.props.testID === 'pane-library')[0].props.style,
    ).not.toContainEqual({ display: 'none' });
    await press(tree, 'back-button');
    // Back from a page opened in Search returns to Search with the query kept.
    expect(host(tree, 'album-page')).toHaveLength(0);
    expect(host(tree, 'search-input')[0].props.value).toBe('moon');
    await ReactTestRenderer.act(async () => {
      searchPane(tree)
        .findAll(
          n => n.props.testID === 'artist-result' && !!n.props.onPress,
        )[0]
        .props.onPress();
    });
    expect(host(tree, 'artist-page')).toHaveLength(1);
  });
});

describe('review fixes', () => {
  const openAlbumFromSearch = async (tree: Tree, id: string) =>
    ReactTestRenderer.act(async () => {
      searchPane(tree)
        .findAll(n => n.props.testID === id && !!n.props.onPress)[0]
        .props.onPress();
    });

  it('returns to Search from a page opened over other Library pages', async () => {
    jest.useFakeTimers();
    const { tree } = await mount([
      song('Moon A', { artist: 'Moonlight', album: 'Moon Album' }),
    ]);
    await press(tree, 'segment-artists');
    await press(tree, 'artist-row');
    expect(host(tree, 'artist-page')).toHaveLength(1);
    await press(tree, 'tab-search');
    await type(tree, 'moon');
    await wait(300);
    await openAlbumFromSearch(tree, 'album-result');
    expect(host(tree, 'album-page')).toHaveLength(1);
    await press(tree, 'back-button');
    expect(host(tree, 'search-input')[0].props.value).toBe('moon');
    expect(
      tree.root.findAll(n => n.props.testID === 'pane-search')[0].props.style,
    ).not.toContainEqual({ display: 'none' });
    await press(tree, 'tab-library');
    expect(host(tree, 'artist-page')).toHaveLength(1);
  });

  it('uses the contract placeholder and opens a page with the field focused', async () => {
    jest.useFakeTimers();
    const { tree } = await inSearch([song('Moon A', { album: 'Moon Album' })]);
    const input = host(tree, 'search-input')[0];
    expect(input.props.placeholder).toBe(
      'Search your songs, albums and artists.',
    );
    await type(tree, 'moon');
    await wait(300);
    // The test renderer has no native input to blur; opening must not throw.
    await openAlbumFromSearch(tree, 'album-result');
    expect(host(tree, 'album-page')).toHaveLength(1);
  });

  it('says Song for song results and shows the hint for a mark-only query', async () => {
    jest.useFakeTimers();
    const { tree } = await inSearch([song('Moon A')]);
    await type(tree, 'moon');
    await wait(300);
    const row = searchPane(tree).findAll(
      n => n.props.testID === 'song-row' && !!n.props.onPress,
    )[0];
    expect(row.props.accessibilityLabel).toBe('Song: Moon A, Artist, 1 minute');
    expect(text(row)).toContain('Song \u00B7 Artist');
    await type(tree, '\u0301');
    await wait(300);
    expect(host(tree, 'search-hint')).toHaveLength(1);
    expect(host(tree, 'search-empty')).toHaveLength(0);
  });

  it('keeps the open folder while a scan runs', async () => {
    const store = new NowPlayingStore();
    let tree!: Tree;
    const mk = (s: LibrarySong[], phase: ScanState['phase']) => (
      <AppShell
        songs={s}
        scan={{ ...scan, phase }}
        nowPlaying={store}
        onRescan={jest.fn()}
        onOpenFiles={jest.fn()}
      />
    );
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(mk(tree3, 'idle'));
    });
    mounted.push(tree);
    await openFolders(tree);
    await openFolder(tree, 'Rock');
    await openFolder(tree, 'Alpha');
    const rest = tree3.filter(s => !s.trackId.includes('Alpha'));
    await ReactTestRenderer.act(async () => {
      tree.update(mk(rest, 'scanning'));
    });
    await ReactTestRenderer.act(async () => {
      tree.update(mk(tree3, 'scanning'));
    });
    expect(text(host(tree, 'folder-title')[0])).toBe('Alpha');
    await ReactTestRenderer.act(async () => {
      tree.update(mk(rest, 'idle'));
    });
    expect(text(host(tree, 'folder-title')[0])).toBe('Rock');
  });
});
