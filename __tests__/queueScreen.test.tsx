import ReactTestRenderer, {
  type ReactTestInstance,
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';
import { AccessibilityInfo, Alert } from 'react-native';
import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import { PlaybackService } from '../src/domain/services/PlaybackService';
import { NowPlayingScreen } from '../src/ui/player/NowPlayingScreen';
import { QueueScreen } from '../src/ui/queue/QueueScreen';
import { SongMenuProvider, useSongMenu } from '../src/ui/songs/SongMenuContext';
import { SongRow } from '../src/ui/songs/SongRow';
import { FakeFileSystem } from '../test-utils/fakes';
import { FakePlayerEngine } from '../test-utils/FakePlayerEngine';

let mockWindow = { width: 390, height: 844, fontScale: 1, scale: 3 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockWindow,
}));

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

const act = ReactTestRenderer.act;
const mounted: Tree[] = [];
beforeEach(() => {
  mockWindow = { width: 390, height: 844, fontScale: 1, scale: 3 };
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockImplementation(() => Promise.resolve(false));
  jest
    .spyOn(AccessibilityInfo, 'announceForAccessibility')
    .mockImplementation();
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(t => t.unmount()));
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const host = (tree: Tree, id: string) =>
  tree.root.findAll(n => n.props.testID === id && typeof n.type === 'string');
const control = (tree: Tree, id: string, index = 0) =>
  tree.root.findAll(
    n =>
      n.props.testID === id &&
      typeof n.type !== 'string' &&
      typeof n.props.onPress === 'function',
  )[index];
const text = (node: ReactTestInstance): string =>
  node
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.flat().join(''))
    .join('|');

async function mount(
  library: LibrarySong[],
  opts: { startAt?: number; extra?: LibrarySong[] } = {},
) {
  const files = new FakeFileSystem();
  [...library, ...(opts.extra ?? [])].forEach(s => files.addFile(s.trackId));
  const engine = new FakePlayerEngine();
  const store = new NowPlayingStore();
  const service = new PlaybackService({
    engine,
    store,
    files,
    documentsDir: async () => '/docs',
    random: () => 0.4,
    now: () => 1_000_000,
  });
  const settle = () =>
    act(async () => {
      for (let i = 0; i < 8; i++) {
        await service.idle();
      }
    });
  const startAt = opts.startAt ?? 0;
  store.playFrom(library, library[startAt].trackId);
  if (opts.extra) {
    store.addToQueue(opts.extra);
  }
  await settle();
  let tree!: Tree;
  const current = library[startAt];
  await act(async () => {
    tree = ReactTestRenderer.create(
      <NowPlayingScreen
        visible
        store={store}
        song={current}
        library={[...library, ...(opts.extra ?? [])]}
        onCollapse={jest.fn()}
        onBrowse={jest.fn()}
      />,
    );
  });
  mounted.push(tree);
  await act(async () => control(tree, 'np-queue').props.onPress());
  return { tree, store, service, engine, settle };
}

const rowTitles = (tree: Tree) =>
  host(tree, 'queue-row').map(r => r.props.accessibilityLabel as string);

describe('queue sheet contents (E04-REQ-55, 56, 65, 68)', () => {
  const list = ['a', 'b', 'c', 'd'].map(id => song(id));

  it('shows Now playing, Playing next and Next from, with Shuffled while shuffle is on', async () => {
    const t = await mount(list, { extra: [song('x')] });
    const all = text(t.tree.root);
    expect(all).toContain('Queue');
    expect(all).toContain('Now playing');
    expect(all).toContain('Playing next|added by you');
    expect(all).toContain('Next from');
    expect(host(t.tree, 'queue-hint')).toHaveLength(1); // only "added by you"
    expect(rowTitles(t.tree)).toEqual([
      'x, Artist, position 1 of 4',
      'b, Artist, position 2 of 4',
      'c, Artist, position 3 of 4',
      'd, Artist, position 4 of 4',
    ]);
    expect(host(t.tree, 'queue-current')[0].props.accessibilityLabel).toBe(
      'Now playing, a, Artist',
    );
    await act(async () => t.store.setShuffle(true));
    await t.settle();
    expect(text(t.tree.root)).toContain('Shuffled');
    expect(text(t.tree.root)).toContain(
      'Reordering the queue doesn\u2019t change your playlist.',
    );
  });

  it('shows the last-song message and hides Clear when nothing is queued', async () => {
    const t = await mount(list, { startAt: 3 });
    expect(text(t.tree.root)).toContain('That\u2019s the last song');
    expect(text(t.tree.root)).toContain('Add to queue');
    expect(host(t.tree, 'queue-clear')).toHaveLength(0);
    expect(rowTitles(t.tree)).toEqual([]);
  });

  it('does not list a song that became unavailable, and keeps the position count right', async () => {
    const t = await mount(list);
    await act(async () => {
      t.tree.update(
        <NowPlayingScreen
          visible
          store={t.store}
          song={list[0]}
          library={[
            list[0],
            list[1],
            { ...list[2], available: false },
            list[3],
          ]}
          onCollapse={jest.fn()}
          onBrowse={jest.fn()}
        />,
      );
    });
    expect(rowTitles(t.tree)).toEqual([
      'b, Artist, position 1 of 2',
      'd, Artist, position 2 of 2',
    ]);
  });

  it('shows "Nothing up next" when the player is empty', async () => {
    const store = new NowPlayingStore();
    let tree!: Tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <QueueScreen visible store={store} library={[]} onClose={jest.fn()} />,
      );
    });
    mounted.push(tree);
    expect(text(tree.root)).toContain('Nothing up next');
  });

  it('closes back to Now Playing', async () => {
    const t = await mount(list);
    expect(host(t.tree, 'queue-sheet')).toHaveLength(1);
    await act(async () => control(t.tree, 'queue-close').props.onPress());
    expect(host(t.tree, 'queue-sheet')).toHaveLength(0);
    expect(host(t.tree, 'now-playing')).toHaveLength(1);
  });
});

describe('queue interactions (E04-REQ-57, 58, 59, 63, 64, 69)', () => {
  const list = ['a', 'b', 'c', 'd'].map(id => song(id));

  it('jumps to a tapped row', async () => {
    const t = await mount(list);
    await act(async () => control(t.tree, 'queue-row', 2).props.onPress());
    await t.settle();
    expect(t.store.getState().currentId).toBe('d.mp3');
    expect(t.engine.tracks[t.engine.index].id).toBe('d.mp3');
  });

  it('offers Move up, Move down and Move to top, and says "Order saved"', async () => {
    const t = await mount(list);
    const row = control(t.tree, 'queue-row', 2); // d
    expect(
      row.props.accessibilityActions.map((a: { label: string }) => a.label),
    ).toEqual([
      'Move up',
      'Move down',
      'Move to top',
      'Play next',
      'Remove from queue',
    ]);
    await act(async () =>
      row.props.onAccessibilityAction({ nativeEvent: { actionName: 'top' } }),
    );
    await t.settle();
    expect(t.store.getQueueView().ids).toEqual([
      'a.mp3',
      'd.mp3',
      'b.mp3',
      'c.mp3',
    ]);
    expect(host(t.tree, 'queue-saved')).toHaveLength(1);
    expect(text(t.tree.root)).toContain('Order saved');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
      'Order saved',
    );
    // Move down on the new first row.
    await act(async () =>
      control(t.tree, 'queue-row', 0).props.onAccessibilityAction({
        nativeEvent: { actionName: 'down' },
      }),
    );
    await t.settle();
    expect(t.store.getQueueView().ids).toEqual([
      'a.mp3',
      'b.mp3',
      'd.mp3',
      'c.mp3',
    ]);
    // The edit reached the engine without a reload.
    expect(t.engine.tracks.map(x => x.id)).toEqual(t.store.getQueueView().ids);
    expect(t.engine.calls.filter(c => c === 'load')).toHaveLength(1);
  });

  it('hides "Order saved" after a moment', async () => {
    jest.useFakeTimers();
    const t = await mount(list);
    await act(async () =>
      control(t.tree, 'queue-row', 1).props.onAccessibilityAction({
        nativeEvent: { actionName: 'up' },
      }),
    );
    expect(host(t.tree, 'queue-saved')).toHaveLength(1);
    await act(async () => jest.advanceTimersByTime(2000));
    expect(host(t.tree, 'queue-saved')).toHaveLength(0);
  });

  it('the row menu offers Play next (Next from rows) and Remove from queue', async () => {
    const t = await mount(list, { extra: [song('x')] });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation();
    await act(async () => control(t.tree, 'queue-row-menu', 2).props.onPress()); // c
    const [title, , buttons] = alert.mock.calls[0];
    expect(title).toBe('c');
    expect(buttons!.map(b => b.text)).toEqual([
      'Play next',
      'Remove from queue',
      'Cancel',
    ]);
    await act(async () => buttons![0].onPress!());
    await t.settle();
    expect(t.store.getQueueView().ids).toEqual([
      'a.mp3',
      'c.mp3',
      'x.mp3',
      'b.mp3',
      'd.mp3',
    ]);
    expect(t.store.getQueueView().upNext).toBe(2);
    alert.mockClear();
    // A Playing next row offers only Remove.
    await act(async () => control(t.tree, 'queue-row-menu', 0).props.onPress());
    expect(alert.mock.calls[0][2]!.map(b => b.text)).toEqual([
      'Remove from queue',
      'Cancel',
    ]);
    await act(async () => alert.mock.calls[0][2]![0].onPress!());
    await t.settle();
    expect(t.store.getQueueView().ids).toEqual([
      'a.mp3',
      'x.mp3',
      'b.mp3',
      'd.mp3',
    ]);
  });

  it('Clear asks first, keeps the current song playing and then shows the last-song message', async () => {
    const t = await mount(list);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation();
    await act(async () => control(t.tree, 'queue-clear').props.onPress());
    expect(alert.mock.calls[0][0]).toBe('Clear the queue?');
    expect(alert.mock.calls[0][1]).toContain('The current song keeps playing.');
    expect(alert.mock.calls[0][1]).toContain(
      'not from your library or playlists',
    );
    expect(t.store.getQueueView().ids).toHaveLength(4); // nothing happens before the answer
    await act(async () => alert.mock.calls[0][2]![1].onPress!());
    await t.settle();
    expect(t.store.getQueueView().ids).toEqual(['a.mp3']);
    expect(t.store.getState().playing).toBe(true);
    expect(text(t.tree.root)).toContain('That\u2019s the last song');
    expect(host(t.tree, 'queue-clear')).toHaveLength(0);
  });

  it('a row reads as one VoiceOver element and the touch targets are 44 pt or more (INV-6)', async () => {
    const t = await mount(list);
    const row = control(t.tree, 'queue-row', 0);
    expect(row.props.accessible).toBe(true);
    const flat = (s: unknown) =>
      Object.assign({}, ...[s].flat(5).filter(Boolean));
    const menu = host(t.tree, 'queue-row-menu')[0];
    expect(flat(menu.props.style).minHeight).toBeGreaterThanOrEqual(44);
    const handle = host(t.tree, 'queue-handle')[0];
    expect(flat(handle.props.style).minWidth).toBeGreaterThanOrEqual(44);
  });

  it('wraps rows at large text sizes', async () => {
    mockWindow = { ...mockWindow, fontScale: 2 };
    const t = await mount(list);
    const title = t.tree.root.findAll(
      n => (n.type as unknown) === 'Text' && n.children.join('') === 'b',
    )[0];
    expect(title.props.numberOfLines).toBe(2);
  });
});

describe('Now playing card, orientation, layout (E04-REQ-63, INV-6, INV-7)', () => {
  const list = ['a', 'b', 'c'].map(id => song(id));

  it('offers Remove from queue for the current song, in a menu and as a VoiceOver action, and the next song plays', async () => {
    const t = await mount(list);
    const card = host(t.tree, 'queue-current')[0];
    expect(card.props.accessibilityActions).toEqual([
      { name: 'remove', label: 'Remove from queue' },
    ]);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation();
    await act(async () =>
      control(t.tree, 'queue-current-menu').props.onPress(),
    );
    expect(alert.mock.calls[0][2]!.map(b => b.text)).toEqual([
      'Remove from queue',
      'Cancel',
    ]);
    await act(async () => alert.mock.calls[0][2]![0].onPress!());
    await t.settle();
    expect(t.store.getState().currentId).toBe('b.mp3');
    expect(t.engine.tracks[t.engine.index].id).toBe('b.mp3');
    await act(async () =>
      card.props.onAccessibilityAction({
        nativeEvent: { actionName: 'remove' },
      }),
    );
    await t.settle();
    expect(t.store.getState().currentId).toBe('c.mp3');
  });

  it('allows every orientation on the queue modal', async () => {
    const t = await mount(list);
    const modals = t.tree.root.findAll(
      n => n.props.supportedOrientations !== undefined,
    );
    expect(modals.length).toBeGreaterThanOrEqual(2);
    modals.forEach(m =>
      expect(m.props.supportedOrientations).toEqual(
        expect.arrayContaining([
          'portrait',
          'landscape-left',
          'landscape-right',
        ]),
      ),
    );
  });

  it('lets rows grow at large text instead of fixing their height', async () => {
    mockWindow = { ...mockWindow, fontScale: 2 };
    const t = await mount(list);
    const flat = (st: unknown) =>
      Object.assign({}, ...[st].flat(5).filter(Boolean));
    const wrap = t.tree.root.findAll(
      n =>
        n.props.onLayout &&
        n.props.style &&
        flat(n.props.style).minHeight === 64,
    );
    expect(wrap.length).toBeGreaterThan(0);
    wrap.forEach(w => expect(flat(w.props.style).height).toBeUndefined());
  });

  it('shows the footer note with upcoming songs and in the last-song state', async () => {
    const t = await mount(list);
    expect(text(t.tree.root)).toContain('Reordering the queue');
    await act(async () => t.store.clearUpcoming());
    await t.settle();
    expect(text(t.tree.root)).toContain('That\u2019s the last song');
    expect(text(t.tree.root)).toContain('Reordering the queue');
  });

  it('gives the song menu a stable function across renders', async () => {
    const store = new NowPlayingStore();
    const seen: unknown[] = [];
    const Probe = () => {
      seen.push(useSongMenu());
      return null;
    };
    let tree!: Tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SongMenuProvider store={store}>
          <Probe />
        </SongMenuProvider>,
      );
    });
    mounted.push(tree);
    await act(async () => {
      tree.update(
        <SongMenuProvider store={store}>
          <Probe />
        </SongMenuProvider>,
      );
    });
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(new Set(seen).size).toBe(1);
  });
});

describe('long press on a song offers Play next and Add to queue (E04-REQ-60, 61)', () => {
  it('queues the song from the menu', async () => {
    const store = new NowPlayingStore();
    const queued: string[] = [];
    store.playNext = s => {
      queued.push(`next:${s[0].trackId}`);
    };
    store.addToQueue = s => {
      queued.push(`add:${s[0].trackId}`);
    };
    const s = song('q');
    let tree!: Tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SongMenuProvider store={store}>
          <SongRow
            song={s}
            current={false}
            playing={false}
            onPress={jest.fn()}
          />
        </SongMenuProvider>,
      );
    });
    mounted.push(tree);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation();
    const row = control(tree, 'song-row');
    await act(async () => row.props.onLongPress());
    const buttons = alert.mock.calls[0][2]!;
    expect(buttons.map(b => b.text)).toEqual([
      'Play next',
      'Add to queue',
      'Cancel',
    ]);
    buttons[0].onPress!();
    buttons[1].onPress!();
    expect(queued).toEqual(['next:q.mp3', 'add:q.mp3']);
  });

  it('is inert for an unavailable song', async () => {
    const store = new NowPlayingStore();
    let tree!: Tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SongMenuProvider store={store}>
          <SongRow
            song={song('q', { available: false })}
            current={false}
            playing={false}
            onPress={jest.fn()}
          />
        </SongMenuProvider>,
      );
    });
    mounted.push(tree);
    expect(control(tree, 'song-row').props.onLongPress).toBeUndefined();
  });
});
