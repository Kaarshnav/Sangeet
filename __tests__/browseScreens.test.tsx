import ReactTestRenderer, {
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';

type Scope = Pick<Tree, 'root'>;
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
  title: id,
  artist: 'Artist',
  album: 'Album',
  durationMs: 60000,
  artPath: null,
  available: true,
  albumArtist: '',
  trackNo: null,
  discNo: null,
  year: null,
  ...over,
});

const mounted: Tree[] = [];
afterEach(() => {
  ReactTestRenderer.act(() => mounted.splice(0).forEach(t => t.unmount()));
});

async function mount(
  songs: LibrarySong[],
  store = new NowPlayingStore(() => 0),
) {
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <AppShell
        songs={songs}
        scan={scan}
        nowPlaying={store}
        onRescan={jest.fn()}
        onOpenFiles={jest.fn()}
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
  return { tree, store };
}

const host = (tree: Scope, id: string) =>
  tree.root.findAll(n => n.props.testID === id && typeof n.type === 'string');
const pressable = (tree: Scope, id: string, at = 0) =>
  tree.root.findAll(
    n => n.props.testID === id && typeof n.props.onPress === 'function',
  )[at];
const press = (tree: Scope, id: string, at = 0) =>
  ReactTestRenderer.act(() => {
    pressable(tree, id, at).props.onPress();
  });
/** Only the open album or artist page, not the lists kept mounted behind it. */
const page = (tree: Tree): Scope => ({
  root: tree.root.findAll(
    n =>
      (n.props.testID === 'album-page' || n.props.testID === 'artist-page') &&
      typeof n.type === 'string',
  )[0],
});
const text = (node: ReactTestRenderer.ReactTestInstance): string =>
  node
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.flat().join(''))
    .join('|');
const flat = (style: unknown): Record<string, unknown> =>
  Object.assign({}, ...[style].flat(5).filter(Boolean));
const labels = (tree: Scope, id: string) =>
  pressableAll(tree, id).map(n => n.props.accessibilityLabel as string);
const pressableAll = (tree: Scope, id: string) =>
  tree.root.findAll(
    n => n.props.testID === id && typeof n.props.onPress === 'function',
  );

const openAlbums = (tree: Scope) => press(tree, 'segment-albums');
const openArtists = (tree: Scope) => press(tree, 'segment-artists');

describe('Albums grid (E03-REQ-25, 26, 27)', () => {
  it('shows a two-column grid with name, artist and the shared cover', async () => {
    const { tree } = await mount([
      song('a', { album: 'Alpha', artPath: '/x/1.jpg' }),
      song('b', { album: 'Alpha', artPath: '/x/2.jpg' }),
      song('c', { album: 'Alpha', artPath: '/x/2.jpg' }),
      song('d', { album: 'Beta' }),
    ]);
    await openAlbums(tree);
    const grid = host(tree, 'albums')[0];
    const list = grid.findAll(n => n.props.numColumns !== undefined)[0];
    expect(list.props.numColumns).toBe(2);
    const cards = pressableAll(tree, 'album-card');
    expect(cards).toHaveLength(2);
    expect(text(cards[0])).toBe('Alpha|Artist');
    const uri = (card: ReactTestRenderer.ReactTestInstance) =>
      card.findAll(n => n.props.testID === 'cover-image')[0]?.props.source.uri;
    expect(uri(cards[0])).toContain('2.jpg');
    expect(uri(cards[1])).toBeUndefined();
    expect(
      cards[1].findAll(n => n.props.testID === 'cover-placeholder').length,
    ).toBeGreaterThan(0);
  });

  it('puts songs with no album tag under one Unknown album', async () => {
    const { tree } = await mount([
      song('a', { album: 'Unknown album' }),
      song('b', { album: 'Unknown album', artist: 'Other' }),
    ]);
    await openAlbums(tree);
    const cards = pressableAll(tree, 'album-card');
    expect(cards).toHaveLength(1);
    expect(text(cards[0])).toContain('Unknown album');
  });
});

describe('Album page (E03-REQ-28 to 33)', () => {
  const twoDisc = [
    song('d1t1', { album: 'Long', trackNo: 1, discNo: 1, year: 2001 }),
    song('d1t2', { album: 'Long', trackNo: 2, discNo: 1, year: 2001 }),
    song('zzz', { album: 'Long', discNo: 1 }),
    song('d2t1', { album: 'Long', trackNo: 1, discNo: 2, year: 2001 }),
  ];

  it('shows disc headings, restarts numbering and puts unnumbered songs last', async () => {
    const { tree } = await mount(twoDisc);
    await openAlbums(tree);
    await press(tree, 'album-card');
    expect(text(host(tree, 'album-summary')[0])).toBe('2001 · 4 songs · 4 min');
    expect(host(tree, 'disc-heading').map(n => text(n))).toEqual([
      'Disc 1',
      'Disc 2',
    ]);
    expect(host(tree, 'disc-heading')[0].props.accessibilityRole).toBe(
      'header',
    );
    expect(labels(tree, 'track-row')).toEqual([
      'Track 1, d1t1, 1 minute',
      'Track 2, d1t2, 1 minute',
      'zzz, 1 minute',
      'Track 1, d2t1, 1 minute',
    ]);
  });

  it('omits a missing year', async () => {
    const { tree } = await mount([
      song('a', { album: 'X' }),
      song('b', { album: 'X' }),
    ]);
    await openAlbums(tree);
    await press(tree, 'album-card');
    expect(text(host(tree, 'album-summary')[0])).toBe('2 songs · 2 min');
  });

  it('reads "1 song" and disables Shuffle for a one-song album', async () => {
    const { tree } = await mount([song('a', { album: 'Single' })]);
    await openAlbums(tree);
    await press(tree, 'album-card');
    expect(text(host(tree, 'album-summary')[0])).toBe('1 song · 1 min');
    const shuffle = host(tree, 'page-shuffle')[0];
    expect(shuffle.props.accessibilityState.disabled).toBe(true);
    expect(host(tree, 'page-play')[0].props.accessibilityState.disabled).toBe(
      false,
    );
  });

  it('shows Various artists and each row its own artist for a compilation', async () => {
    const { tree } = await mount(
      ['A', 'B', 'C'].map(a => song(`t${a}`, { album: 'Mix', artist: a })),
    );
    await openAlbums(tree);
    await press(tree, 'album-card');
    expect(text(host(tree, 'album-artist')[0])).toBe('Various artists');
    expect(host(tree, 'track-artist').map(n => text(n))).toEqual([
      'A',
      'B',
      'C',
    ]);
    // Taps open the Various artists page listing the compilation.
    await press(tree, 'album-artist');
    expect(text(host(tree, 'artist-name')[0])).toBe('Various artists');
    expect(pressableAll(page(tree), 'album-card')).toHaveLength(1);
  });

  it('opens the artist page from the artist name, and Back returns', async () => {
    const { tree } = await mount(twoDisc);
    await openAlbums(tree);
    await press(tree, 'album-card');
    const button = pressable(tree, 'album-artist');
    expect(button.props.accessibilityLabel).toBe(
      'Artist: Artist, opens artist',
    );
    await press(tree, 'album-artist');
    expect(host(tree, 'artist-page')).toHaveLength(1);
    expect(host(tree, 'album-page')).toHaveLength(0);
    await press(tree, 'back-button');
    expect(host(tree, 'album-page')).toHaveLength(1);
    await press(tree, 'back-button');
    expect(host(tree, 'album-page')).toHaveLength(0);
    expect(host(tree, 'segments')).toHaveLength(1);
  });

  it('keeps the page open when the listener visits another tab and returns', async () => {
    const { tree } = await mount(twoDisc);
    await openAlbums(tree);
    await press(tree, 'album-card');
    await press(tree, 'tab-search');
    await press(tree, 'tab-library');
    expect(host(tree, 'album-page')).toHaveLength(1);
  });
});

describe('Artists list (E03-REQ-34, 35, 36)', () => {
  it('merges "ABBA" and "abba " and shows initial avatar, name and count', async () => {
    const { tree } = await mount([
      song('a', { artist: 'ABBA' }),
      song('b', { artist: 'abba ' }),
      song('c', { artist: 'Zed' }),
    ]);
    await openArtists(tree);
    const rows = pressableAll(tree, 'artist-row');
    expect(rows).toHaveLength(2);
    expect(text(rows[0])).toBe('A|ABBA|2 songs');
    expect(rows[0].props.accessibilityLabel).toBe('ABBA, 2 songs');
    expect(text(rows[1])).toBe('Z|Zed|1 song');
  });

  it('greys Unknown artist and opens it like any artist page', async () => {
    const { tree } = await mount([
      song('a', { artist: 'Unknown artist' }),
      song('b', { artist: 'Zed' }),
    ]);
    await openArtists(tree);
    const rows = pressableAll(tree, 'artist-row');
    expect(text(rows[1])).toContain('Unknown artist');
    const name = rows[1].findAll(n => n.props.numberOfLines === 2)[0];
    expect(flat(name.props.style).color).toBe('#6B6460');
    await press(tree, 'artist-row', 1);
    expect(text(host(tree, 'artist-name')[0])).toBe('Unknown artist');
    expect(text(host(tree, 'artist-summary')[0])).toBe('1 album · 1 song');
  });
});

describe('Artist page (E03-REQ-37, 38)', () => {
  const library = [
    ...[1, 2, 3, 4].map(n =>
      song(`s${n}`, { album: `Album ${n}`, artPath: `/c/${n}.jpg` }),
    ),
    song('other', { artist: 'Else', album: 'Elsewhere' }),
  ];

  async function openArtist() {
    const ctx = await mount(library);
    await openArtists(ctx.tree);
    await press(ctx.tree, 'artist-row');
    return ctx;
  }

  it('shows collage, counts, an Albums grid and a Songs list with album names', async () => {
    const { tree } = await openArtist();
    expect(host(tree, 'artist-collage')).toHaveLength(1);
    expect(text(host(tree, 'artist-name')[0])).toBe('Artist');
    expect(text(host(tree, 'artist-summary')[0])).toBe('4 albums · 4 songs');
    expect(pressableAll(page(tree), 'album-card')).toHaveLength(4);
    const rows = pressableAll(page(tree), 'song-row');
    expect(rows).toHaveLength(4);
    expect(text(rows[0])).toContain('Album 1');
    // Opening an album from the grid.
    await press(page(tree), 'album-card', 1);
    expect(host(tree, 'album-page')).toHaveLength(1);
  });

  it('uses an initial avatar instead of a collage for one album', async () => {
    const { tree } = await mount([song('a'), song('b')]);
    await openArtists(tree);
    await press(tree, 'artist-row');
    expect(host(tree, 'artist-collage')).toHaveLength(0);
    expect(host(tree, 'artist-avatar').length).toBeGreaterThan(0);
  });

  it('replaces the queue on Play, and shuffles on Shuffle', async () => {
    const { tree, store } = await openArtist();
    await press(tree, 'page-play');
    expect(store.getState().queue).toEqual([
      's1.mp3',
      's2.mp3',
      's3.mp3',
      's4.mp3',
    ]);
    expect(store.getState().currentId).toBe('s1.mp3');
    // random() = 0 rotates the list: a shuffle, and never other artists' songs.
    await press(tree, 'page-shuffle');
    expect(store.getState().queue).toEqual([
      's2.mp3',
      's3.mp3',
      's4.mp3',
      's1.mp3',
    ]);
  });

  it('queues the page songs when a song is tapped', async () => {
    const { tree, store } = await openArtist();
    await press(page(tree), 'song-row', 2);
    expect(store.getState().queue).toHaveLength(4);
    expect(store.getState().currentId).toBe('s3.mp3');
  });
});

describe('Unavailable songs (INV-4)', () => {
  it('greys the row, ignores the tap and never queues it', async () => {
    const songs = [
      song('a', { album: 'X', trackNo: 1 }),
      song('b', { album: 'X', trackNo: 2, available: false }),
    ];
    const { tree, store } = await mount(songs);
    await openAlbums(tree);
    await press(tree, 'album-card');
    expect(text(host(tree, 'album-summary')[0])).toBe('1 song · 1 min');
    expect(host(page(tree) as Tree, 'unavailable-label')).toHaveLength(1);
    expect(labels(page(tree), 'track-row')[1]).toContain('Unavailable');
    await press(page(tree), 'track-row', 1);
    expect(store.getState().currentId).toBeNull();
    await press(tree, 'page-play');
    expect(store.getState().queue).toEqual(['a.mp3']);
  });
});

describe('Accessibility (INV-6)', () => {
  it('gives the playing track a pulse indicator and label', async () => {
    const { tree, store } = await mount([
      song('a', { album: 'X', trackNo: 1 }),
      song('b', { album: 'X', trackNo: 2 }),
    ]);
    await openAlbums(tree);
    await press(tree, 'album-card');
    await ReactTestRenderer.act(() => {
      store.playFrom([song('a', { album: 'X', trackNo: 1 })], 'a.mp3');
    });
    expect(labels(tree, 'track-row')[0]).toBe(
      'Track 1, a, 1 minute, now playing',
    );
    expect(
      host(page(tree) as Tree, 'pulse-bars-active').length,
    ).toBeGreaterThan(0);
  });
});

describe('page stack across rescans', () => {
  const songs = [
    song('a', { artist: 'One', album: 'First' }),
    song('b', { artist: 'Two', album: 'Second' }),
  ];
  const view = (list: LibrarySong[], phase: ScanState['phase']) => (
    <AppShell
      songs={list}
      scan={{ ...scan, phase }}
      nowPlaying={new NowPlayingStore()}
      onRescan={jest.fn()}
      onOpenFiles={jest.fn()}
    />
  );

  it('keeps pages while a scan runs and pops only the routes that are gone after it', async () => {
    const { tree } = await mount(songs);
    await openArtists(tree);
    await press(tree, 'artist-row'); // artist One
    await press(page(tree), 'album-card'); // album First
    expect(host(tree, 'album-page')).toHaveLength(1);
    // Scan running, library briefly empty of Two's music: nothing is popped.
    await ReactTestRenderer.act(async () => {
      tree.update(view([songs[0]], 'scanning'));
    });
    expect(host(tree, 'album-page')).toHaveLength(1);
    // Scan done: album First and artist One still exist, so both stay.
    await ReactTestRenderer.act(async () => {
      tree.update(view([songs[0]], 'idle'));
    });
    expect(host(tree, 'album-page')).toHaveLength(1);
    await press(tree, 'back-button');
    expect(host(tree, 'artist-page')).toHaveLength(1);
    // Artist One disappears: that page is popped, back at the lists.
    await ReactTestRenderer.act(async () => {
      tree.update(view([songs[1]], 'idle'));
    });
    expect(host(tree, 'artist-page')).toHaveLength(0);
    expect(host(tree, 'segments')).toHaveLength(1);
  });
});
