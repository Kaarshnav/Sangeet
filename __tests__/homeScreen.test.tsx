import ReactTestRenderer, {
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';
import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import type { ScanState } from '../src/domain/services/ScanService';
import { AppState } from 'react-native';
import { cleanRecent, greetingFor } from '../src/domain/services/home';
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
  durationMs: 205000,
  artPath: null,
  available: true,
  ...over,
});

const mounted: Tree[] = [];
afterEach(() => {
  ReactTestRenderer.act(() => mounted.splice(0).forEach(t => t.unmount()));
});

async function mount(
  songs: LibrarySong[],
  home: React.ComponentProps<typeof AppShell>['home'] = {},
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
        home={home}
      />,
    );
  });
  mounted.push(tree);
  return { tree, store };
}

const host = (tree: Tree, id: string) =>
  tree.root.findAll(n => n.props.testID === id && typeof n.type === 'string');
const pressable = (tree: Tree, id: string, at = 0) =>
  tree.root.findAll(
    n => n.props.testID === id && typeof n.props.onPress === 'function',
  )[at];
const press = (tree: Tree, id: string, at = 0) =>
  ReactTestRenderer.act(() => {
    pressable(tree, id, at).props.onPress();
  });
const text = (node: ReactTestRenderer.ReactTestInstance): string =>
  node
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.flat().join(''))
    .join('|');
const flat = (style: unknown): Record<string, unknown> =>
  Object.assign({}, ...[style].flat(5).filter(Boolean));
const at = (h: number) => () => new Date(2026, 0, 5, h, 0);

describe('Home', () => {
  it('opens on Home (INV-9)', async () => {
    const { tree } = await mount([song('a')]);
    expect(
      flat(host(tree, 'pane-home')[0].props.style).display,
    ).toBeUndefined();
    expect(flat(host(tree, 'pane-library')[0].props.style).display).toBe(
      'none',
    );
  });

  it('greets by time of day with the fixed line (E03-REQ-47)', async () => {
    const m = await mount([song('a')], { now: at(8) });
    expect(text(host(m.tree, 'home')[0])).toContain(
      'Good morning|Pick up the music',
    );
    const e = await mount([song('a')], { now: at(20) });
    expect(text(host(e.tree, 'home')[0])).toContain(
      'Good evening|Pick up the music',
    );
    expect(greetingFor(at(12)())).toBe('Good afternoon');
    expect(greetingFor(at(16)())).toBe('Good afternoon');
    expect(greetingFor(at(17)())).toBe('Good evening');
    expect(greetingFor(at(3)())).toBe('Good evening');
  });

  it('shows the loaded song in the Continue card and opens Now Playing (E03-REQ-48)', async () => {
    const onOpenNowPlaying = jest.fn();
    const { tree, store } = await mount([song('Raag', { artist: 'Ravi' })], {
      positionMs: 72000,
      onOpenNowPlaying,
    });
    ReactTestRenderer.act(() => store.playFrom([song('Raag')], 'Raag.mp3'));
    const card = pressable(tree, 'continue-card');
    const t = text(card);
    expect(t).toContain('Raag');
    expect(t).toContain('Ravi');
    expect(t).toContain('1:12 / 3:25');
    expect(host(tree, 'continue-card')[0]).toBeDefined();
    expect(
      card.findAll(
        n =>
          n.props.testID === 'cover-placeholder' && typeof n.type === 'string',
      ).length,
    ).toBe(1);
    press(tree, 'continue-card');
    expect(onOpenNowPlaying).toHaveBeenCalledTimes(1);
    expect(host(tree, 'nothing-playing')).toHaveLength(0);
    expect(host(tree, 'dock-card')).toHaveLength(1); // Dock unchanged.
  });

  it('shows the empty card while nothing is loaded; the Continue card opens the player (E03-REQ-49)', async () => {
    const { tree, store } = await mount([song('a')]);
    const t = text(host(tree, 'nothing-playing')[0]);
    expect(t).toBe('Nothing playing yet|Pick a song to get started.');
    expect(host(tree, 'continue-card')).toHaveLength(0);
    ReactTestRenderer.act(() => store.playFrom([song('a')], 'a.mp3'));
    expect(host(tree, 'nothing-playing')).toHaveLength(0);
    const card = host(tree, 'continue-card')[0];
    // Story 4.2: the card now opens Now Playing, without changing the queue.
    expect(card.props.accessibilityState.disabled).toBe(false);
    const before = JSON.stringify(store.getState());
    press(tree, 'continue-card');
    expect(JSON.stringify(store.getState())).toBe(before);
    expect(host(tree, 'now-playing')).toHaveLength(1);
    expect(host(tree, 'continue-card')).toHaveLength(1);
  });

  it('hides the carousel without recents and shows it with them (E03-REQ-50)', async () => {
    const songs = [
      song('a'),
      song('b'),
      song('c'),
      song('gone', { available: false }),
    ];
    const none = await mount(songs);
    expect(host(none.tree, 'recent-carousel')).toHaveLength(0);
    const some = await mount(songs, { recent: songs });
    expect(host(some.tree, 'recent-carousel')).toHaveLength(1);
    expect(
      some.tree.root.findAll(
        n =>
          n.props.testID === 'recent-item' &&
          typeof n.props.onPress === 'function',
      ),
    ).toHaveLength(3);
    press(some.tree, 'recent-item', 1);
    expect(some.store.getState().currentId).toBe('b.mp3');
    expect(some.store.getState().queue).toEqual(['a.mp3', 'b.mp3', 'c.mp3']);
  });

  it('opens the library segment from each chip; Favourites is inert (E03-REQ-51)', async () => {
    const onOpenFavourites = jest.fn();
    for (const k of ['songs', 'albums', 'artists', 'folders']) {
      const { tree } = await mount([song('a')], { onOpenFavourites });
      press(tree, `chip-${k}`);
      expect(
        flat(host(tree, 'pane-library')[0].props.style).display,
      ).toBeUndefined();
      expect(flat(host(tree, 'pane-home')[0].props.style).display).toBe('none');
      expect(host(tree, k === 'songs' ? 'library' : k).length).toBeGreaterThan(
        0,
      );
      const seg = tree.root.findAll(
        n =>
          n.props.testID === `segment-${k}` &&
          typeof n.props.onPress === 'function',
      )[0];
      expect(seg.props.accessibilityState?.selected).toBe(true);
    }
    const { tree } = await mount([song('a')], { onOpenFavourites });
    press(tree, 'chip-favourites');
    expect(onOpenFavourites).toHaveBeenCalledTimes(1);
    expect(
      flat(host(tree, 'pane-home')[0].props.style).display,
    ).toBeUndefined();
    const bare = await mount([song('a')]);
    expect(() => press(bare.tree, 'chip-favourites')).not.toThrow();
    expect(pressable(tree, 'chip-songs').props.accessibilityRole).toBe(
      'button',
    );
  });

  it('tints the background from the cover and clears it without one (E03-REQ-52)', async () => {
    const songs = [
      song('a', { artPath: '/art/one.jpg' }),
      song('b', { artPath: '/art/two.jpg' }),
      song('c'),
    ];
    const { tree, store } = await mount(songs);
    expect(host(tree, 'home-tint')).toHaveLength(0);
    const tintOf = () =>
      flat(host(tree, 'home-tint')[0].props.style).backgroundColor;
    ReactTestRenderer.act(() => store.playFrom(songs, 'a.mp3'));
    const first = tintOf();
    ReactTestRenderer.act(() => store.playFrom(songs, 'b.mp3'));
    const second = tintOf();
    expect(first).toMatch(/^hsla\(.*0\.1\)$/);
    expect(second).not.toBe(first);
    ReactTestRenderer.act(() => store.playFrom(songs, 'c.mp3'));
    expect(host(tree, 'home-tint')).toHaveLength(0);
  });

  it('labels the card from the parts that exist and hides the duplicate text (INV-6)', async () => {
    const onOpenNowPlaying = jest.fn();
    const at0 = await mount([song('Raag', { artist: 'Ravi' })], {
      onOpenNowPlaying,
    });
    ReactTestRenderer.act(() => at0.store.playFrom([song('Raag')], 'Raag.mp3'));
    const c0 = host(at0.tree, 'continue-card')[0];
    expect(c0.props.accessibilityLabel).toBe('Continue listening: Raag, Ravi');
    expect(c0.props.accessibilityState).toEqual({ disabled: false });
    const at72 = await mount([song('Raag')], {
      positionMs: 72000,
      onOpenNowPlaying,
    });
    ReactTestRenderer.act(() =>
      at72.store.playFrom([song('Raag')], 'Raag.mp3'),
    );
    expect(host(at72.tree, 'continue-card')[0].props.accessibilityLabel).toBe(
      'Continue listening: Raag, Artist, 1 minute 12 seconds of 3 minutes 25 seconds',
    );
    const pos = host(at72.tree, 'continue-position')[0];
    expect(pos.props.importantForAccessibility).toBe('no');
    press(at72.tree, 'continue-card');
    expect(onOpenNowPlaying).toHaveBeenCalledTimes(1);
  });

  it('announces the Favourites chip as disabled until it has a handler, and marks section headers', async () => {
    const off = await mount([song('a')], { now: at(20) });
    expect(
      host(off.tree, 'chip-favourites')[0].props.accessibilityState,
    ).toEqual({ disabled: true });
    expect(host(off.tree, 'chip-songs')[0].props.accessibilityState).toEqual({
      disabled: false,
    });
    const on = await mount([song('a')], { onOpenFavourites: jest.fn() });
    expect(
      host(on.tree, 'chip-favourites')[0].props.accessibilityState,
    ).toEqual({ disabled: false });
    const headers = host(off.tree, 'home')[0]
      .findAll(
        n =>
          n.props.accessibilityRole === 'header' && typeof n.type === 'string',
      )
      .map(n => text(n));
    expect(headers).toEqual([
      'Good evening',
      'Continue listening',
      'Your library',
    ]);
  });

  it('refreshes the greeting on foreground and when Home is selected (E03-REQ-47)', async () => {
    let hour = 8;
    const clock = () => new Date(2026, 0, 5, hour, 0);
    let handler: (s: string) => void = () => {};
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _: string,
      h: (s: string) => void,
    ) => {
      handler = h;
      return { remove: jest.fn() };
    }) as never);
    const { tree } = await mount([song('a')], { now: clock });
    const head = () => text(host(tree, 'home')[0]).split('|')[0];
    expect(head()).toBe('Good morning');
    hour = 20;
    ReactTestRenderer.act(() => handler('active'));
    expect(head()).toBe('Good evening');
    hour = 9;
    await press(tree, 'tab-library');
    await press(tree, 'tab-home');
    expect(head()).toBe('Good morning');
    spy.mockRestore();
  });

  it('survives an invalid clock (E03-REQ-47)', () => {
    expect(greetingFor(new Date(NaN))).toBe('Hello');
  });

  it('dedupes recents and drops songs no longer in the library (E03-REQ-50)', async () => {
    const a = song('a');
    const b = song('b');
    expect(
      cleanRecent([a, b, a, song('x')], [a, b]).map(s => s.trackId),
    ).toEqual(['a.mp3', 'b.mp3']);
    const { tree } = await mount([a, b], { recent: [a, a, b, song('x')] });
    expect(
      tree.root.findAll(
        n =>
          n.props.testID === 'recent-item' &&
          typeof n.props.onPress === 'function',
      ),
    ).toHaveLength(2);
  });
});
