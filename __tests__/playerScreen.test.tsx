import ReactTestRenderer, {
  type ReactTestInstance,
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';
import { AccessibilityInfo } from 'react-native';
import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import { PlaybackService } from '../src/domain/services/PlaybackService';
import { PlaybackNotice } from '../src/domain/services/playbackSignals';
import type { ScanState } from '../src/domain/services/ScanService';
import { AppShell } from '../src/ui/shell/AppShell';
import {
  NowPlayingScreen,
  claimsSwipe,
  swipeCollapses,
} from '../src/ui/player/NowPlayingScreen';
import { FakeFileSystem } from '../test-utils/fakes';
import { FakePlayerEngine } from '../test-utils/FakePlayerEngine';

let mockWindow = { width: 390, height: 844, fontScale: 1, scale: 3 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockWindow,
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
  durationMs: 200000,
  artPath: null,
  available: true,
  ...over,
});

const mounted: Tree[] = [];
let reduceMotion = false;
beforeEach(() => {
  mockWindow = { width: 390, height: 844, fontScale: 1, scale: 3 };
  reduceMotion = false;
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockImplementation(() => Promise.resolve(reduceMotion));
});
afterEach(() => {
  ReactTestRenderer.act(() => mounted.splice(0).forEach(t => t.unmount()));
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const host = (tree: Tree, id: string) =>
  tree.root.findAll(n => n.props.testID === id && typeof n.type === 'string');
const one = (tree: Tree, id: string) => {
  const found = host(tree, id);
  expect(found).toHaveLength(1);
  return found[0];
};
/** The composite Pressable (carries onPress / onLongPress / actions). */
const control = (tree: Tree, id: string) => {
  const found = tree.root.findAll(
    n =>
      n.props.testID === id &&
      typeof n.type !== 'string' &&
      (typeof n.props.onPress === 'function' ||
        typeof n.props.onLongPress === 'function'),
  );
  expect(found.length).toBeGreaterThan(0);
  return found[0];
};
/** The Pressable of a Next or Previous button: it carries the long press and VoiceOver actions. */
const longPressable = (tree: Tree, id: string) => {
  const found = tree.root.findAll(
    n =>
      n.props.testID === id &&
      typeof n.type !== 'string' &&
      typeof n.props.onLongPress === 'function',
  );
  expect(found).toHaveLength(1);
  return found[0];
};
const text = (node: ReactTestInstance): string =>
  node
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.flat().join(''))
    .join('|');
const flat = (style: unknown): Record<string, unknown> =>
  Object.assign({}, ...[style].flat(5).filter(Boolean));
const act = ReactTestRenderer.act;

async function mountPlayer(
  songs: LibrarySong[],
  opts: {
    current?: string | null;
    onCollapse?: () => void;
    onBrowse?: () => void;
    notice?: PlaybackNotice;
  } = {},
) {
  const store = new NowPlayingStore(() => 0);
  const current = opts.current === undefined ? songs[0]?.trackId : opts.current;
  if (current) {
    store.playFrom(
      songs.map(s => ({ ...s, available: true })),
      current,
    );
  }
  const shown = songs.find(s => s.trackId === current) ?? null;
  const props = {
    notice: opts.notice,
    onCollapse: opts.onCollapse ?? jest.fn(),
    onBrowse: opts.onBrowse ?? jest.fn(),
  };
  let tree!: Tree;
  const render = (s: LibrarySong | null) => (
    <NowPlayingScreen visible store={store} song={s} {...props} />
  );
  await act(async () => {
    tree = ReactTestRenderer.create(render(shown));
  });
  mounted.push(tree);
  const show = (s: LibrarySong | null) =>
    act(async () => {
      tree.update(render(s));
    });
  return { tree, store, show, ...props };
}

async function mountApp(songs: LibrarySong[], progressSpy?: { open: number }) {
  const files = new FakeFileSystem();
  songs.forEach(s => files.addFile(s.trackId));
  const engine = new FakePlayerEngine();
  const store = new NowPlayingStore();
  if (progressSpy) {
    const subscribe = store.subscribeProgress;
    store.subscribeProgress = l => {
      progressSpy.open += 1;
      const off = subscribe(l);
      return () => {
        progressSpy.open -= 1;
        off();
      };
    };
  }
  const service = new PlaybackService({
    engine,
    store,
    files,
    documentsDir: async () => '/docs',
  });
  const settle = () =>
    act(async () => {
      for (let i = 0; i < 6; i++) {
        await service.idle();
      }
    });
  let tree!: Tree;
  const shell = (list: LibrarySong[]) => (
    <AppShell
      songs={list}
      scan={scan}
      nowPlaying={store}
      onRescan={jest.fn()}
      onOpenFiles={jest.fn()}
    />
  );
  await act(async () => {
    tree = ReactTestRenderer.create(shell(songs));
  });
  mounted.push(tree);
  const update = (list: LibrarySong[]) =>
    act(async () => {
      tree.update(shell(list));
    });
  return { tree, store, engine, service, settle, update };
}

describe('same state everywhere and opening (E04-REQ-24, 25, 28)', () => {
  const songs = [song('a'), song('b'), song('c')];

  it('opens from the dock card, agrees with it, and collapse keeps playing', async () => {
    const t = await mountApp(songs);
    expect(host(t.tree, 'now-playing')).toHaveLength(0);
    act(() => t.store.playFrom(songs, 'b.mp3'));
    await t.settle();
    await act(async () => control(t.tree, 'dock-open').props.onPress());
    const player = one(t.tree, 'now-playing');
    expect(one(t.tree, 'np-title').children.join('')).toBe('b');
    expect(one(t.tree, 'np-play').props.accessibilityLabel).toBe('Pause');
    // A change made on the card shows in the player and the reverse.
    await act(async () => control(t.tree, 'dock-next').props.onPress());
    await t.settle();
    expect(one(t.tree, 'np-title').children.join('')).toBe('c');
    await act(async () => control(t.tree, 'np-play').props.onPress());
    await t.settle();
    expect(one(t.tree, 'dock-play').props.accessibilityLabel).toBe('Play');
    expect(player).toBeDefined();
    await act(async () => control(t.tree, 'np-play').props.onPress());
    await t.settle();
    // Collapse: the player goes, playback goes on.
    await act(async () => control(t.tree, 'np-collapse').props.onPress());
    expect(host(t.tree, 'now-playing')).toHaveLength(0);
    expect(t.engine.playing).toBe(true);
    expect(t.store.getState().playing).toBe(true);
  });

  it('opens from the Home Continue card with the live position', async () => {
    const t = await mountApp(songs);
    act(() => t.store.playFrom(songs, 'a.mp3'));
    await t.settle();
    act(() =>
      t.engine.emit({
        type: 'progress',
        positionMs: 72000,
        durationMs: 200000,
      }),
    );
    const card = host(t.tree, 'continue-position')[0];
    expect(text(card.parent!)).toContain('1:12 / 3:20');
    await act(async () => control(t.tree, 'continue-card').props.onPress());
    expect(host(t.tree, 'now-playing')).toHaveLength(1);
    expect(one(t.tree, 'seek-elapsed').children.join('')).toBe('1:12');
  });

  it('shows the dock progress line from the live position', async () => {
    const t = await mountApp(songs);
    act(() => t.store.playFrom(songs, 'a.mp3'));
    await t.settle();
    act(() =>
      t.engine.emit({
        type: 'progress',
        positionMs: 50000,
        durationMs: 200000,
      }),
    );
    expect(flat(one(t.tree, 'dock-progress-fill').props.style).width).toBe(
      '25%',
    );
  });

  it('collapses with a swipe down but not a sideways or short one', async () => {
    expect(claimsSwipe(2, 40)).toBe(true);
    expect(claimsSwipe(60, 40)).toBe(false);
    expect(claimsSwipe(0, -40)).toBe(false);
    expect(swipeCollapses(140, 0)).toBe(true);
    expect(swipeCollapses(30, 1.5)).toBe(true);
    expect(swipeCollapses(30, 0.2)).toBe(false);
    const p = await mountPlayer([song('a')]);
    const root = one(p.tree, 'now-playing');
    expect(typeof root.props.onMoveShouldSetResponder).toBe('function');
    expect(typeof root.props.onResponderRelease).toBe('function');
  });
});

describe('layout (E04-REQ-26, 27, 54)', () => {
  it('shows every portrait part', async () => {
    const p = await mountPlayer([song('a', { artist: 'Ravi' })]);
    one(p.tree, 'np-portrait');
    expect(text(one(p.tree, 'now-playing'))).toContain('Now playing');
    one(p.tree, 'np-artwork');
    expect(one(p.tree, 'np-title').children.join('')).toBe('a');
    expect(one(p.tree, 'np-artist').children.join('')).toBe('Ravi');
    for (const id of [
      'seek-bar',
      'np-shuffle',
      'np-previous',
      'np-play',
      'np-next',
      'np-repeat',
      'np-speed',
      'np-collapse',
    ]) {
      one(p.tree, id);
    }
    // The queue button is an extension point for story 4.3.
    expect(host(p.tree, 'np-queue')).toHaveLength(0);
  });

  it('puts the artwork at left and the controls at right in landscape', async () => {
    mockWindow = { width: 844, height: 390, fontScale: 1, scale: 3 };
    const p = await mountPlayer([song('a')]);
    one(p.tree, 'np-landscape');
    expect(host(p.tree, 'np-portrait')).toHaveLength(0);
    const land = one(p.tree, 'np-landscape');
    const [left, right] = land.children as ReactTestInstance[];
    expect(
      left.findAll(
        n => n.props.testID === 'np-artwork' && typeof n.type === 'string',
      ).length,
    ).toBe(1);
    expect(
      right.findAll(n => n.props.testID === 'np-play').length,
    ).toBeGreaterThan(0);
    expect(
      right.findAll(
        n => n.props.testID === 'np-title' && typeof n.type === 'string',
      ).length,
    ).toBe(1);
    // No top bar title in landscape, but still a way back.
    expect(text(one(p.tree, 'now-playing'))).not.toContain('Now playing');
    one(p.tree, 'np-collapse');
  });

  it('shrinks the artwork first at large text, keeps controls 44pt and wraps text', async () => {
    const small = await mountPlayer([song('a')]);
    const normal = flat(one(small.tree, 'np-artwork').props.style)
      .width as number;
    mockWindow = { width: 390, height: 844, fontScale: 2, scale: 3 };
    const big = await mountPlayer([song('a')]);
    const shrunk = flat(one(big.tree, 'np-artwork').props.style)
      .width as number;
    expect(shrunk).toBeLessThan(normal);
    expect(one(big.tree, 'np-title').props.numberOfLines).toBe(2);
    for (const id of [
      'np-shuffle',
      'np-previous',
      'np-play',
      'np-next',
      'np-repeat',
      'np-speed',
      'np-collapse',
    ]) {
      const style = flat(control(big.tree, id).props.style);
      const w = (style.minWidth ?? style.width) as number;
      const h = (style.minHeight ?? style.height) as number;
      expect(w).toBeGreaterThanOrEqual(44);
      expect(h).toBeGreaterThanOrEqual(44);
    }
  });
});

describe('seek bar (E04-REQ-29, 30, 53)', () => {
  const grab = (tree: Tree, x: number, width = 200) => {
    const bar = one(tree, 'seek-bar');
    act(() => {
      bar.props.onLayout({ nativeEvent: { layout: { width } } });
      bar.props.onResponderGrant({ nativeEvent: { locationX: x } });
    });
    return bar;
  };

  it('seeks on a tap and while dragging, with elapsed left and remaining right', async () => {
    const p = await mountPlayer([song('a')]);
    act(() => p.store.mirrorProgress({ positionMs: 0, durationMs: 200000 }));
    const bar = grab(p.tree, 100);
    expect(one(p.tree, 'seek-elapsed').children.join('')).toBe('1:40');
    expect(one(p.tree, 'seek-remaining').children.join('')).toBe('-1:40');
    act(() => bar.props.onResponderMove({ nativeEvent: { locationX: 50 } }));
    expect(one(p.tree, 'seek-elapsed').children.join('')).toBe('0:50');
    act(() => bar.props.onResponderRelease({ nativeEvent: { locationX: 50 } }));
    expect(p.store.getProgress().positionMs).toBe(50000);
    // Dragging past the ends stays inside the song.
    grab(p.tree, 999);
    act(() =>
      bar.props.onResponderRelease({ nativeEvent: { locationX: 999 } }),
    );
    expect(p.store.getProgress().positionMs).toBe(199000);
  });

  it('shows h:mm:ss for a two-hour song', async () => {
    const p = await mountPlayer([song('long', { durationMs: 7200000 })]);
    act(() =>
      p.store.mirrorProgress({ positionMs: 3723000, durationMs: 7200000 }),
    );
    expect(one(p.tree, 'seek-elapsed').children.join('')).toBe('1:02:03');
    expect(one(p.tree, 'seek-remaining').children.join('')).toBe('-57:57');
    act(() => p.store.mirrorProgress({ positionMs: 0, durationMs: 7200000 }));
    expect(one(p.tree, 'seek-remaining').children.join('')).toBe('-2:00:00');
  });

  it('is adjustable and reads position of duration', async () => {
    const p = await mountPlayer([song('a')]);
    act(() =>
      p.store.mirrorProgress({ positionMs: 72000, durationMs: 205000 }),
    );
    const bar = one(p.tree, 'seek-bar');
    expect(bar.props.accessibilityRole).toBe('adjustable');
    expect(bar.props.accessibilityValue.text).toBe(
      '1 minute 12 of 3 minutes 25',
    );
    act(() =>
      bar.props.onAccessibilityAction({
        nativeEvent: { actionName: 'increment' },
      }),
    );
    expect(p.store.getProgress().positionMs).toBe(82000);
    act(() =>
      bar.props.onAccessibilityAction({
        nativeEvent: { actionName: 'decrement' },
      }),
    );
    expect(p.store.getProgress().positionMs).toBe(72000);
  });
});

describe('Next and Previous long press (E04-REQ-31, 32, 34, 37, 38)', () => {
  it('long press jumps, shows the cue and does not change the song', async () => {
    const t = await mountApp([song('a'), song('b')]);
    act(() => t.store.playFrom([song('a'), song('b')], 'a.mp3'));
    await t.settle();
    act(() =>
      t.engine.emit({
        type: 'progress',
        positionMs: 60000,
        durationMs: 200000,
      }),
    );
    await act(async () => control(t.tree, 'dock-open').props.onPress());
    await act(async () => longPressable(t.tree, 'np-next').props.onLongPress());
    await t.settle();
    expect(t.engine.calls).toContain('seek:90000');
    expect(t.engine.skips).toEqual([]);
    expect(t.store.getState().currentId).toBe('a.mp3');
    expect(text(one(t.tree, 'np-cue'))).toBe('+30s');
    await act(async () =>
      longPressable(t.tree, 'np-previous').props.onLongPress(),
    );
    await t.settle();
    expect(t.engine.calls).toContain('seek:60000');
    expect(text(one(t.tree, 'np-cue'))).toBe('-30s');
    expect(t.store.getState().currentId).toBe('a.mp3');
    // A plain tap still changes song (story 4.1 rules).
    await act(async () => control(t.tree, 'np-next').props.onPress());
    await t.settle();
    expect(t.store.getState().currentId).toBe('b.mp3');
  });

  it('long press on the dock Next jumps forward and shows a cue', async () => {
    const t = await mountApp([song('a'), song('b')]);
    act(() => t.store.playFrom([song('a'), song('b')], 'a.mp3'));
    await t.settle();
    act(() =>
      t.engine.emit({
        type: 'progress',
        positionMs: 10000,
        durationMs: 200000,
      }),
    );
    await act(async () =>
      longPressable(t.tree, 'dock-next').props.onLongPress(),
    );
    await t.settle();
    expect(t.engine.calls).toContain('seek:40000');
    expect(t.store.getState().currentId).toBe('a.mp3');
    expect(text(one(t.tree, 'dock-cue'))).toBe('+30s');
  });

  it('offers both VoiceOver actions and runs them', async () => {
    const t = await mountApp([song('a'), song('b')]);
    act(() => t.store.playFrom([song('a'), song('b')], 'a.mp3'));
    await t.settle();
    act(() =>
      t.engine.emit({
        type: 'progress',
        positionMs: 70000,
        durationMs: 200000,
      }),
    );
    await act(async () => control(t.tree, 'dock-open').props.onPress());
    const next = longPressable(t.tree, 'np-next').props;
    const prev = longPressable(t.tree, 'np-previous').props;
    expect(
      next.accessibilityActions.map((a: { label: string }) => a.label),
    ).toEqual(['Skip forward 30 seconds']);
    expect(
      prev.accessibilityActions.map((a: { label: string }) => a.label),
    ).toEqual(['Skip back 30 seconds']);
    const dock = longPressable(t.tree, 'dock-next').props;
    expect(dock.accessibilityActions[0].label).toBe('Skip forward 30 seconds');
    await act(async () =>
      next.onAccessibilityAction({ nativeEvent: { actionName: 'jump' } }),
    );
    await act(async () =>
      prev.onAccessibilityAction({ nativeEvent: { actionName: 'jump' } }),
    );
    await t.settle();
    expect(t.engine.calls).toEqual(
      expect.arrayContaining(['seek:100000', 'seek:70000']),
    );
  });
});

describe('shuffle, repeat and speed controls (E04-REQ-41, 42, 45, 46)', () => {
  it('shows the on-state with a dot and a label, not by color alone', async () => {
    const p = await mountPlayer([song('a'), song('b')]);
    expect(host(p.tree, 'shuffle-dot')).toHaveLength(0);
    expect(one(p.tree, 'np-shuffle').props.accessibilityLabel).toBe(
      'Shuffle off',
    );
    await act(async () => control(p.tree, 'np-shuffle').props.onPress());
    expect(one(p.tree, 'shuffle-dot')).toBeDefined();
    expect(one(p.tree, 'np-shuffle').props.accessibilityLabel).toBe(
      'Shuffle on',
    );
    expect(one(p.tree, 'np-shuffle').props.accessibilityState.selected).toBe(
      true,
    );
  });

  it('cycles repeat off, all, one and shows one as ①', async () => {
    const p = await mountPlayer([song('a'), song('b')]);
    const label = () => one(p.tree, 'np-repeat').props.accessibilityLabel;
    expect(label()).toBe('Repeat off');
    expect(host(p.tree, 'repeat-dot')).toHaveLength(0);
    await act(async () => control(p.tree, 'np-repeat').props.onPress());
    expect(label()).toBe('Repeat all');
    expect(one(p.tree, 'repeat-dot')).toBeDefined();
    await act(async () => control(p.tree, 'np-repeat').props.onPress());
    expect(label()).toBe('Repeat one');
    expect(text(one(p.tree, 'np-repeat'))).toBe('①');
    await act(async () => control(p.tree, 'np-repeat').props.onPress());
    expect(label()).toBe('Repeat off');
  });

  it('opens a speed sheet with six choices and applies the pick', async () => {
    const p = await mountPlayer([song('a')]);
    expect(one(p.tree, 'np-speed').props.accessibilityLabel).toBe(
      'Playback speed 1 times',
    );
    expect(host(p.tree, 'speed-sheet')).toHaveLength(0);
    await act(async () => control(p.tree, 'np-speed').props.onPress());
    one(p.tree, 'speed-sheet');
    for (const k of ['0.5', '0.75', '1', '1.25', '1.5', '2']) {
      one(p.tree, `speed-${k}`);
    }
    expect(one(p.tree, 'speed-1').props.accessibilityState.selected).toBe(true);
    await act(async () => control(p.tree, 'speed-1.25').props.onPress());
    expect(host(p.tree, 'speed-sheet')).toHaveLength(0);
    expect(p.store.getModes().rate).toBe(1.25);
    expect(text(one(p.tree, 'np-speed'))).toBe('1.25×');
    expect(one(p.tree, 'np-speed').props.accessibilityLabel).toBe(
      'Playback speed 1.25 times',
    );
  });

  it('labels play and pause', async () => {
    const p = await mountPlayer([song('a')]);
    expect(one(p.tree, 'np-play').props.accessibilityLabel).toBe('Pause');
    await act(async () => control(p.tree, 'np-play').props.onPress());
    expect(one(p.tree, 'np-play').props.accessibilityLabel).toBe('Play');
    expect(one(p.tree, 'np-next').props.accessibilityLabel).toBe('Next track');
    expect(one(p.tree, 'np-previous').props.accessibilityLabel).toBe(
      'Previous track',
    );
  });
});

describe('backdrop (E04-REQ-48, 49)', () => {
  const withArt = (id: string) =>
    song(id, { artPath: `file:///docs/${id}.jpg` });

  it('blurs the cover under a wash and scrim and crossfades on song change', async () => {
    const p = await mountPlayer([withArt('a'), withArt('b')]);
    const image = one(p.tree, 'backdrop-image');
    expect(image.props.blurRadius).toBeGreaterThan(0);
    one(p.tree, 'backdrop-wash');
    expect(host(p.tree, 'np-backdrop-prev')).toHaveLength(0);
    await p.show(withArt('b'));
    expect(host(p.tree, 'np-backdrop-prev')).toHaveLength(1);
    expect(host(p.tree, 'np-backdrop-current')).toHaveLength(1);
  });

  it('swaps at once with Reduce Motion on', async () => {
    reduceMotion = true;
    const p = await mountPlayer([withArt('a'), withArt('b')]);
    await p.show(withArt('b'));
    expect(host(p.tree, 'np-backdrop-prev')).toHaveLength(0);
    const [cur] = host(p.tree, 'np-backdrop-current');
    expect(cur).toBeDefined();
    expect(one(p.tree, 'backdrop-image').props.source.uri).toBe(
      'file:///docs/b.jpg',
    );
  });
});

describe('states (E04-REQ-50, 51, 52)', () => {
  it('shows the Sangeet mark tile and the file name when there is no art or tag', async () => {
    const p = await mountPlayer([song('Raag Yaman', { title: '' })]);
    one(p.tree, 'cover-placeholder');
    expect(host(p.tree, 'np-backdrop-current')).toHaveLength(0);
    expect(one(p.tree, 'np-title').children.join('')).toBe('Raag Yaman');
  });

  it('dims the controls and says the file is missing', async () => {
    const gone = song('a', { available: false });
    const p = await mountPlayer([gone]);
    await p.show(gone);
    expect(text(one(p.tree, 'np-missing'))).toBe(
      'File not found. It may have been deleted or renamed.',
    );
    for (const id of ['np-previous', 'np-next']) {
      expect(control(p.tree, id).props.disabled).toBe(true);
    }
    expect(one(p.tree, 'np-play').props.accessibilityState.disabled).toBe(true);
    expect(one(p.tree, 'seek-bar').props.accessibilityState.disabled).toBe(
      true,
    );
  });

  it('shows the empty state with a Browse library button', async () => {
    const p = await mountPlayer([], { current: null });
    const empty = one(p.tree, 'np-empty');
    expect(text(empty)).toBe(
      '♪|Nothing playing|Pick a song from your library to start.|Browse library',
    );
    await act(async () => control(p.tree, 'np-browse').props.onPress());
    expect(p.onBrowse).toHaveBeenCalledTimes(1);
    expect(host(p.tree, 'np-play')).toHaveLength(0);
  });

  it('switches to the empty state when the song goes away', async () => {
    const p = await mountPlayer([song('a')]);
    await p.show(null);
    one(p.tree, 'np-empty');
  });
});

describe('review fixes in the player', () => {
  it('shows no cue when the jump did not move the position', async () => {
    const t = await mountApp([song('a'), song('b')]);
    act(() => t.store.playFrom([song('a'), song('b')], 'a.mp3'));
    await t.settle();
    await act(async () => control(t.tree, 'dock-open').props.onPress());
    // At 0:00 a jump back moves nothing.
    await act(async () =>
      longPressable(t.tree, 'np-previous').props.onLongPress(),
    );
    expect(host(t.tree, 'np-cue')).toHaveLength(0);
    expect(t.engine.calls.some(c => c.startsWith('seek'))).toBe(false);
    // Past the end changes song instead.
    act(() =>
      t.engine.emit({
        type: 'progress',
        positionMs: 190000,
        durationMs: 200000,
      }),
    );
    await act(async () => longPressable(t.tree, 'np-next').props.onLongPress());
    await t.settle();
    expect(t.store.getState().currentId).toBe('b.mp3');
    expect(host(t.tree, 'np-cue')).toHaveLength(0);
    expect(host(t.tree, 'dock-cue')).toHaveLength(0);
  });

  it('shows playback messages inside the player', async () => {
    const notice = new PlaybackNotice();
    const p = await mountPlayer([song('a')], { notice });
    act(() => notice.show('Skipped to the next track.'));
    const toast = one(p.tree, 'playback-toast');
    expect(text(toast)).toBe('Skipped to the next track.');
    expect(
      one(p.tree, 'now-playing').findAll(
        n => n.props.testID === 'playback-toast',
      ).length,
    ).toBeGreaterThan(0);
    act(() => notice.clear());
  });

  it('fades the old cover out when the next song has no art', async () => {
    const art = song('a', { artPath: 'file:///docs/a.jpg' });
    const p = await mountPlayer([art, song('b')]);
    await p.show(song('b'));
    expect(host(p.tree, 'np-backdrop-prev')).toHaveLength(1);
    expect(host(p.tree, 'np-backdrop-current')).toHaveLength(0);
  });

  it('lets VoiceOver close the speed sheet without picking', async () => {
    const p = await mountPlayer([song('a')]);
    await act(async () => control(p.tree, 'np-speed').props.onPress());
    await act(async () => control(p.tree, 'speed-close').props.onPress());
    expect(host(p.tree, 'speed-sheet')).toHaveLength(0);
    expect(p.store.getModes().rate).toBe(1);
    await act(async () => control(p.tree, 'np-speed').props.onPress());
    const escape = p.tree.root.findAll(
      n => typeof n.props.onAccessibilityEscape === 'function',
    )[0];
    act(() => escape.props.onAccessibilityEscape());
    expect(host(p.tree, 'speed-sheet')).toHaveLength(0);
  });

  it('scrolls the landscape controls', async () => {
    mockWindow = { width: 844, height: 300, fontScale: 2, scale: 3 };
    const p = await mountPlayer([song('a')]);
    const right = p.tree.root.findAll(
      n => n.props.testID === 'np-right' && typeof n.type !== 'string',
    )[0];
    expect(right).toBeDefined();
    expect(
      right.findAll(n => n.props.testID === 'np-play').length,
    ).toBeGreaterThan(0);
  });

  it('follows the clock on Home only while Home shows', async () => {
    const spy = { open: 0 };
    const t = await mountApp([song('a')], spy);
    // The app opens on Home: the Continue card is the only progress listener there.
    const onHome = spy.open;
    act(() => control(t.tree, 'tab-library').props.onPress());
    expect(spy.open).toBeLessThan(onHome);
    act(() => control(t.tree, 'tab-home').props.onPress());
    expect(spy.open).toBe(onHome);
  });

  it('stops playback and shows the empty player when the current song disappears', async () => {
    const list = [song('a'), song('b')];
    const t = await mountApp(list);
    act(() => t.store.playFrom(list, 'a.mp3'));
    await t.settle();
    await act(async () => control(t.tree, 'dock-open').props.onPress());
    expect(t.engine.playing).toBe(true);
    await t.update([song('a', { available: false }), song('b')]);
    await t.settle();
    expect(t.engine.playing).toBe(false);
    expect(t.store.getState().currentId).toBeNull();
    expect(t.store.getState().playing).toBe(false);
    one(t.tree, 'np-empty');
  });
});
