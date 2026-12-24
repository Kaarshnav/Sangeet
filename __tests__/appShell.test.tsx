import ReactTestRenderer, {
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';
import { ActionSheetIOS } from 'react-native';
import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import type { ScanState } from '../src/domain/services/ScanService';
import { AppShell } from '../src/ui/shell/AppShell';

let mockWindow = { width: 390, height: 844, fontScale: 1, scale: 3 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockWindow,
}));

const scanState = (over: Partial<ScanState> = {}): ScanState => ({
  phase: 'idle',
  hasCompleted: true,
  showProgress: false,
  progress: { done: 0, total: 0 },
  unsupportedFormats: [],
  libraryVersion: 0,
  lastResult: null,
  error: null,
  ...over,
});

const song = (id: string, over: Partial<LibrarySong> = {}): LibrarySong => ({
  trackId: `${id}.mp3`,
  title: id,
  artist: 'Artist',
  album: 'Album',
  durationMs: 205000,
  artPath: null,
  available: true,
  ...over,
});

const mounted: Tree[] = [];
// Unmount so the pulse-bar animation loops stop and Jest can exit.
afterEach(() => {
  ReactTestRenderer.act(() => mounted.splice(0).forEach(t => t.unmount()));
});

async function mount(
  songs: LibrarySong[],
  opts: { scan?: ScanState; store?: NowPlayingStore } = {},
) {
  const store = opts.store ?? new NowPlayingStore();
  const onRescan = jest.fn();
  const onOpenFiles = jest.fn();
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <AppShell
        songs={songs}
        scan={opts.scan ?? scanState()}
        nowPlaying={store}
        onRescan={onRescan}
        onOpenFiles={onOpenFiles}
      />,
    );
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
  return { tree, store, onRescan, onOpenFiles };
}

const host = (tree: Tree, id: string) =>
  tree.root.findAll(n => n.props.testID === id && typeof n.type === 'string');
const one = (tree: Tree, id: string) => {
  const found = host(tree, id);
  expect(found).toHaveLength(1);
  return found[0];
};
const text = (node: ReactTestRenderer.ReactTestInstance): string =>
  node
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.flat().join(''))
    .join('|');
const pressables = (tree: Tree, id: string) =>
  tree.root.findAll(
    n => n.props.testID === id && typeof n.props.onPress === 'function',
  );
const press = (tree: Tree, id: string) =>
  ReactTestRenderer.act(() => {
    expect(pressables(tree, id)).toHaveLength(1);
    pressables(tree, id)[0].props.onPress();
  });
const rows = (tree: Tree) => pressables(tree, 'song-row');
const flat = (style: unknown): Record<string, unknown> =>
  Object.assign({}, ...[style].flat(5).filter(Boolean));

beforeEach(() => {
  mockWindow = { width: 390, height: 844, fontScale: 1, scale: 3 };
});

describe('dock (E03-REQ-01, 02, 03)', () => {
  it('shows four tabs with the active one selected and no card without a song', async () => {
    const { tree } = await mount([song('a')]);
    for (const k of ['home', 'library', 'playlists', 'search']) {
      expect(host(tree, `tab-${k}`)).toHaveLength(1);
    }
    expect(one(tree, 'tab-library').props.accessibilityState.selected).toBe(
      true,
    );
    expect(one(tree, 'tab-home').props.accessibilityState.selected).toBe(false);
    expect(host(tree, 'dock-card')).toHaveLength(0);
    await press(tree, 'tab-search');
    expect(one(tree, 'tab-search').props.accessibilityState.selected).toBe(
      true,
    );
  });

  it('shows the now-playing card, labelled, once a song is loaded', async () => {
    const { tree, store } = await mount([song('a'), song('b')]);
    await ReactTestRenderer.act(() =>
      store.playFrom([song('a'), song('b')], 'b.mp3'),
    );
    const card = one(tree, 'dock-card');
    expect(text(card)).toContain('b');
    expect(
      card.findAll(n => n.props.accessibilityLabel === 'Now playing: b, Artist')
        .length,
    ).toBeGreaterThan(0);
    expect(one(tree, 'dock-play').props.accessibilityLabel).toBe('Pause');
  });
});

describe('top bar and segments (E03-REQ-04, 05, 06)', () => {
  it('shows a Home button and title off Home, the mark and name on Home', async () => {
    const { tree } = await mount([song('a')]);
    expect(host(tree, 'home-button')).toHaveLength(1);
    expect(text(one(tree, 'top-bar'))).toContain('Library');
    await press(tree, 'tab-playlists');
    expect(text(one(tree, 'top-bar'))).toContain('Playlists');
    await press(tree, 'home-button');
    expect(host(tree, 'home-button')).toHaveLength(0);
    expect(text(one(tree, 'top-bar'))).toContain('Sangeet');
  });

  it('has Settings and ⋯ on every screen and no equalizer', async () => {
    const { tree } = await mount([song('a')]);
    for (const k of ['home', 'library', 'playlists', 'search']) {
      await press(tree, `tab-${k}`);
      expect(host(tree, 'settings-button')).toHaveLength(1);
      expect(host(tree, 'menu-button')).toHaveLength(1);
      expect(
        tree.root.findAll(n =>
          /equali[sz]er/i.test(String(n.props.accessibilityLabel)),
        ),
      ).toHaveLength(0);
    }
  });

  it('the ⋯ menu offers Rescan library and Open Sangeet folder in Files', async () => {
    const spy = jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation((opts, cb) => {
        expect(opts.options).toEqual([
          'Rescan library',
          'Open Sangeet folder in Files',
          'Cancel',
        ]);
        cb(0);
        cb(1);
      });
    const { tree, onRescan, onOpenFiles } = await mount([song('a')]);
    await press(tree, 'menu-button');
    expect(onRescan).toHaveBeenCalledTimes(1);
    expect(onOpenFiles).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('shows Songs, Albums, Artists and Folders segments', async () => {
    const { tree } = await mount([song('a')]);
    for (const k of ['songs', 'albums', 'artists', 'folders']) {
      expect(host(tree, `segment-${k}`)).toHaveLength(1);
    }
    expect(one(tree, 'segment-songs').props.accessibilityState.selected).toBe(
      true,
    );
  });
});

describe('tab memory (E03-REQ-07, 12)', () => {
  it('keeps every pane mounted and only hides the inactive ones', async () => {
    const { tree } = await mount([song('a')]);
    const list = one(tree, 'library');
    await press(tree, 'tab-search');
    expect(one(tree, 'library')).toBe(list); // Same instance: scroll state survives.
    expect(flat(one(tree, 'pane-library').props.style).display).toBe('none');
    expect(flat(one(tree, 'pane-search').props.style).display).toBeUndefined();
    await press(tree, 'tab-library');
    expect(flat(one(tree, 'pane-library').props.style).display).toBeUndefined();
  });

  it('builds Home, Folders and Search', async () => {
    const { tree } = await mount([song('a')]);
    await press(tree, 'segment-folders');
    expect(host(tree, 'folders')).toHaveLength(1);
    expect(host(tree, 'search')).toHaveLength(1);
    expect(host(tree, 'home')).toHaveLength(1);
  });
});

describe('songs list (E03-REQ-13, 14, 15)', () => {
  it('lists songs in title order with count, Play all and Shuffle', async () => {
    const songs = ['Zed', 'Éclair', 'The Wall', 'Apple'].map(t => song(t));
    const { tree } = await mount(songs);
    const labels = rows(tree).map(r => r.props.accessibilityLabel as string);
    expect(labels.map(l => l.split(',')[0])).toEqual([
      'Apple',
      'Éclair',
      'The Wall',
      'Zed',
    ]);
    expect(text(one(tree, 'song-count'))).toBe('4 songs');
    expect(host(tree, 'play-all')).toHaveLength(1);
    expect(host(tree, 'shuffle')).toHaveLength(1);
  });

  it('Play all and Shuffle fill the queue from the visible list', async () => {
    const { tree, store } = await mount([song('b'), song('a')]);
    await press(tree, 'play-all');
    expect(store.getState().queue).toEqual(['a.mp3', 'b.mp3']);
    await press(tree, 'shuffle');
    expect([...store.getState().queue].sort()).toEqual(['a.mp3', 'b.mp3']);
  });
});

describe('tapping (E03-REQ-17, 18, 19)', () => {
  it('replaces the queue and marks the current row; the second tap does not restart', async () => {
    const { tree, store } = await mount([song('a'), song('b'), song('c')]);
    await ReactTestRenderer.act(() => rows(tree)[1].props.onPress());
    expect(store.getState()).toMatchObject({
      queue: ['a.mp3', 'b.mp3', 'c.mp3'],
      currentId: 'b.mp3',
    });
    const before = store.getState();
    await ReactTestRenderer.act(() => rows(tree)[1].props.onPress());
    expect(store.getState()).toBe(before);
    expect(rows(tree)[1].props.accessibilityLabel).toMatch(/now playing$/);
    expect(rows(tree)[0].props.accessibilityLabel).not.toMatch(/now playing/);
  });

  it('shows animating pulse bars while playing, still bars when paused, saffron title', async () => {
    const { tree, store } = await mount([song('a'), song('b')]);
    await ReactTestRenderer.act(() => rows(tree)[0].props.onPress());
    expect(host(tree, 'pulse-bars-active')).toHaveLength(1);
    const title = rows(tree)[0].findAll(
      n => (n.type as unknown) === 'Text' && n.children.join('') === 'a',
    )[0];
    expect(flat(title.props.style).color).toBe('#C93A22');
    await ReactTestRenderer.act(() => store.togglePlaying());
    expect(host(tree, 'pulse-bars-active')).toHaveLength(0);
    expect(host(tree, 'pulse-bars-paused')).toHaveLength(1);
  });
});

describe('unavailable, late art, tags, duration (E03-REQ-20 to 23; INV-4)', () => {
  it('greys an unavailable row, excludes it from counts and ignores its tap', async () => {
    const { tree, store } = await mount([
      song('a'),
      song('gone', { available: false }),
    ]);
    expect(text(one(tree, 'song-count'))).toBe('1 song');
    expect(text(one(tree, 'unavailable-count'))).toBe('1 unavailable');
    const label = one(tree, 'unavailable-label');
    expect(text(label)).toBe('Unavailable');
    expect(flat(label.props.style).color).toBe('#B3261E');
    const goneRow = rows(tree).find(r =>
      /gone/.test(r.props.accessibilityLabel),
    )!;
    expect(goneRow.props.accessibilityState.disabled).toBe(true);
    await ReactTestRenderer.act(() => goneRow.props.onPress());
    expect(store.getState().currentId).toBeNull();
  });

  it('shows a placeholder tile without art, and after a failed load', async () => {
    const { tree } = await mount([
      song('a'),
      song('b', { artPath: '/cache/b.jpg' }),
    ]);
    expect(host(tree, 'cover-placeholder')).toHaveLength(1);
    const img = one(tree, 'cover-image');
    expect(img.props.source.uri).toBe('file:///cache/b.jpg');
    await ReactTestRenderer.act(() => img.props.onError());
    expect(host(tree, 'cover-placeholder')).toHaveLength(2);
    expect(host(tree, 'cover-image')).toHaveLength(0);
  });

  it('shows file name, Unknown artist and --:-- for missing data', async () => {
    const { tree } = await mount([
      song('x', {
        trackId: 'Dir/Lost.flac',
        title: '',
        artist: '',
        durationMs: 0,
      }),
    ]);
    const t = text(rows(tree)[0]);
    expect(t).toContain('Lost');
    expect(t).toContain('Unknown artist');
    expect(t).toContain('--:--');
    expect(rows(tree)[0].props.accessibilityLabel).toBe('Lost, Unknown artist');
  });
});

describe('scanning banner (E03-REQ-24)', () => {
  it('shows the banner and keeps cached songs while a scan runs', async () => {
    const { tree } = await mount([song('a')], {
      scan: scanState({
        phase: 'scanning',
        hasCompleted: false,
        showProgress: true,
      }),
    });
    expect(text(one(tree, 'scan-banner'))).toBe(
      "Scanning your music… songs appear as they're found.",
    );
    expect(rows(tree)).toHaveLength(1);
  });

  it('has no banner for a scan shorter than a second', async () => {
    const { tree } = await mount([song('a')], {
      scan: scanState({ phase: 'scanning', hasCompleted: false }),
    });
    expect(host(tree, 'scan-banner')).toHaveLength(0);
  });

  it('has no banner when idle', async () => {
    const { tree } = await mount([song('a')]);
    expect(host(tree, 'scan-banner')).toHaveLength(0);
  });
});

describe('review fixes', () => {
  it('a recycled cover forgets an earlier load failure and encodes the path', async () => {
    let tree!: Tree;
    const { Cover } = require('../src/ui/songs/Cover');
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(<Cover artPath="/c/a#1?%.jpg" />);
    });
    mounted.push(tree);
    expect(one(tree, 'cover-image').props.source.uri).toBe(
      'file:///c/a%231%3F%25.jpg',
    );
    await ReactTestRenderer.act(() => one(tree, 'cover-image').props.onError());
    expect(host(tree, 'cover-placeholder')).toHaveLength(1);
    await ReactTestRenderer.act(() => {
      tree.update(<Cover artPath="/c/b.jpg" />);
    });
    expect(host(tree, 'cover-image')).toHaveLength(1);
  });

  it('prunes the current song when a rescan removes it', async () => {
    const store = new NowPlayingStore();
    const a = song('a');
    const b = song('b');
    const { tree } = await mount([a, b], { store });
    await ReactTestRenderer.act(() => store.playFrom([a, b], 'b.mp3'));
    expect(host(tree, 'dock-card')).toHaveLength(1);
    await ReactTestRenderer.act(() => {
      tree.update(
        <AppShell
          songs={[a]}
          scan={scanState()}
          nowPlaying={store}
          onRescan={jest.fn()}
          onOpenFiles={jest.fn()}
        />,
      );
    });
    expect(store.getState().currentId).toBeNull();
    expect(host(tree, 'dock-card')).toHaveLength(0);
  });

  it('disables the inert Settings gear and themes the action sheet', async () => {
    const spy = jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(() => {});
    const { tree } = await mount([song('a')]);
    expect(one(tree, 'settings-button').props.accessibilityState.disabled).toBe(
      true,
    );
    await press(tree, 'menu-button');
    expect(spy.mock.calls[0][0].userInterfaceStyle).toBe('light');
    spy.mockRestore();
  });
});

describe('orientation and Dynamic Type (E03-REQ-11, 54)', () => {
  it('uses a compact dock in landscape', async () => {
    const portrait = flat(
      (await mount([song('a')])).tree.root.findAll(
        n => n.props.testID === 'dock',
      )[0].props.style,
    );
    mockWindow = { width: 844, height: 390, fontScale: 1, scale: 3 };
    const { tree } = await mount([song('a')]);
    const landscape = flat(one(tree, 'dock').props.style);
    expect(portrait.paddingVertical).toBeUndefined();
    expect(landscape.paddingVertical).toBe(4);
  });

  it('wraps titles to two lines at the largest text size', async () => {
    const lines = async () =>
      (await mount([song('a')])).tree.root
        .findAll(
          n => (n.type as unknown) === 'Text' && n.children.join('') === 'a',
        )
        .map(n => n.props.numberOfLines);
    expect(await lines()).toContain(1);
    mockWindow = { ...mockWindow, fontScale: 2.5 };
    expect(await lines()).toContain(2);
  });
});
