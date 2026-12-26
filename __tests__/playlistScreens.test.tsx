import ReactTestRenderer, {
  type ReactTestInstance,
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';
import { AccessibilityInfo, ActionSheetIOS, Alert } from 'react-native';
import { SqliteRepositories } from '../src/adapters/db/SqliteRepositories';
import type {
  LibrarySong,
  TrackUpsert,
} from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import { PlaylistService } from '../src/domain/services/PlaylistService';
import type { ScanState } from '../src/domain/services/ScanService';
import { NowPlayingScreen } from '../src/ui/player/NowPlayingScreen';
import { PlaylistProvider } from '../src/ui/playlists/PlaylistContext';
import { AppShell } from '../src/ui/shell/AppShell';
import { NodeSqliteDriver } from '../test-utils/NodeSqliteDriver';

let mockWindow = { width: 390, height: 844, fontScale: 1, scale: 3 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockWindow,
}));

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

const scanState: ScanState = {
  phase: 'idle',
  hasCompleted: true,
  showProgress: false,
  progress: { done: 0, total: 0 },
  unsupportedFormats: [],
  libraryVersion: 0,
  lastResult: null,
  error: null,
};

const row = (id: string, over: Partial<TrackUpsert> = {}): TrackUpsert => ({
  trackId: `${id}.mp3`,
  sizeBytes: 1,
  mtimeMs: 1,
  title: id,
  artist: 'Artist',
  album: 'Album',
  albumArtist: '',
  trackNo: null,
  discNo: null,
  genre: null,
  durationMs: 205000,
  artPath: null,
  ...over,
});

/** Real SQLite behind the service; `songs` is what the app would hold after a scan. */
async function setup(
  ids: string[],
  over: Record<string, Partial<TrackUpsert>> = {},
) {
  const repo = new SqliteRepositories(new NodeSqliteDriver());
  await repo.runMigrations();
  await repo.upsertTracks(ids.map(id => row(id, over[id])));
  const service = new PlaylistService(repo, 'en');
  const songs = await repo.listSongs();
  return { repo, service, songs };
}
type Env = Awaited<ReturnType<typeof setup>>;

const settle = () =>
  act(async () => {
    for (let i = 0; i < 12; i++) {
      await new Promise<void>(resolve => setImmediate(resolve));
    }
  });

const host = (tree: Tree, id: string) =>
  tree.root.findAll(n => n.props.testID === id && typeof n.type === 'string');
const pressables = (tree: Tree, id: string) =>
  tree.root.findAll(
    n => n.props.testID === id && typeof n.props.onPress === 'function',
  );
const text = (node: ReactTestInstance): string =>
  node
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.flat().join(''))
    .join('|');
const press = async (tree: Tree, id: string, index = 0) => {
  const target = pressables(tree, id)[index];
  if (!target) {
    throw new Error(`nothing to press: ${id}`);
  }
  await act(async () => {
    target.props.onPress();
  });
  await settle();
};
const type = async (tree: Tree, id: string, value: string) => {
  await act(async () => {
    host(tree, id)[0].props.onChangeText(value);
  });
};
/** Rows in display order (the tree order of recycled rows is not the screen order). */
const shown = (tree: Tree) =>
  tree.root
    .findAll(n => n.props.entry && typeof n.props.index === 'number')
    .sort((x, y) => x.props.index - y.props.index)
    .map(n => n.props.entry.trackId as string);
const toast = (tree: Tree) => host(tree, 'playback-toast').map(text);

async function mountShell(env: Env, store = new NowPlayingStore()) {
  let tree!: Tree;
  const render = (songs: LibrarySong[]) => (
    <AppShell
      songs={songs}
      scan={scanState}
      nowPlaying={store}
      playlists={env.service}
      onRescan={jest.fn()}
      onOpenFiles={jest.fn()}
    />
  );
  await act(async () => {
    tree = ReactTestRenderer.create(render(env.songs));
  });
  mounted.push(tree);
  await settle();
  const rerender = (songs: LibrarySong[]) =>
    act(async () => tree.update(render(songs)));
  return { tree, store, rerender };
}
const goPlaylists = (tree: Tree) => press(tree, 'tab-playlists');
const goLibrary = (tree: Tree) => press(tree, 'tab-library');

const createPlaylist = async (env: Env, name: string, ids: string[] = []) => {
  const out = await env.service.create(
    name,
    env.songs.filter(s => ids.includes(s.trackId)),
  );
  if (!out.ok) {
    throw new Error('create failed');
  }
  return out.id;
};

const alertSpy = () => jest.spyOn(Alert, 'alert').mockImplementation();
const alertButtons = (spy: jest.SpyInstance) =>
  (spy.mock.calls[spy.mock.calls.length - 1][2] ?? []) as {
    text: string;
    onPress?: () => void;
  }[];
const tapAlert = async (spy: jest.SpyInstance, label: string) => {
  const b = alertButtons(spy).find(x => x.text === label);
  if (!b?.onPress) {
    throw new Error(`no alert button ${label}`);
  }
  await act(async () => {
    await b.onPress!();
  });
  await settle();
};
const sheetMenu = (choice: number) =>
  jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation((_o, cb) => cb(choice));

describe('Playlists tab (E05-REQ-01, 02, 04 to 06)', () => {
  it('lists Favourites, Recently played, New playlist, then playlists A to Z with counts', async () => {
    const env = await setup(['a', 'b', 'c']);
    await createPlaylist(env, 'zebra', ['a.mp3']);
    await createPlaylist(env, 'Road trip', ['a.mp3', 'b.mp3', 'c.mp3']);
    await env.repo.removeTracks(['c.mp3']);
    const { tree } = await mountShell(env);
    await goPlaylists(tree);
    const labels = [
      ...host(tree, 'row-favourites'),
      ...host(tree, 'row-recents'),
      ...host(tree, 'playlist-row'),
      ...host(tree, 'new-playlist'),
    ].map(p => p.props.accessibilityLabel);
    expect(labels).toEqual([
      'Favourites',
      'Recently played',
      'Road trip, 2 songs',
      'zebra, 1 song',
      'New playlist',
    ]);
    // Story 5.2 owns these two rows: inert here.
    expect(host(tree, 'row-favourites')[0].props.accessibilityState).toEqual({
      disabled: true,
    });
  });

  it('opens the New playlist sheet: focused 60-character field, Create disabled', async () => {
    const env = await setup(['a']);
    const { tree } = await mountShell(env);
    await goPlaylists(tree);
    await press(tree, 'new-playlist');
    const input = host(tree, 'playlist-name-input')[0];
    expect(input.props.autoFocus).toBe(true);
    expect(input.props.maxLength).toBeUndefined();
    expect(input.props.accessibilityLabel).toBe('Playlist name');
    expect(pressables(tree, 'name-confirm')[0].props.disabled).toBe(true);
    // The error reads from the start while the name is empty (E05-REQ-05).
    expect(text(host(tree, 'name-error')[0])).toBe('Name can\u2019t be empty');
    expect(host(tree, 'name-sheet-subtitle')).toHaveLength(0);
  });

  it('shows "Name can\u2019t be empty" for spaces and keeps Create off', async () => {
    const env = await setup(['a']);
    const { tree } = await mountShell(env);
    await goPlaylists(tree);
    await press(tree, 'new-playlist');
    await type(tree, 'playlist-name-input', '   ');
    expect(text(host(tree, 'name-error')[0])).toBe('Name can\u2019t be empty');
    expect(pressables(tree, 'name-confirm')[0].props.disabled).toBe(true);
    expect(await env.service.list()).toEqual([]);
  });

  it('creates with the trimmed name, toasts, and lists it; a duplicate name is allowed', async () => {
    const env = await setup(['a']);
    const { tree } = await mountShell(env);
    await goPlaylists(tree);
    for (let i = 0; i < 2; i++) {
      await press(tree, 'new-playlist');
      await type(tree, 'playlist-name-input', '  Road trip ');
      await press(tree, 'name-confirm');
      expect(toast(tree)).toEqual(['Created \u201CRoad trip\u201D']);
      expect(host(tree, 'new-playlist-sheet')).toHaveLength(0);
    }
    expect(pressables(tree, 'playlist-row')).toHaveLength(2);
  });

  it('Cancel closes the sheet without creating', async () => {
    const env = await setup(['a']);
    const { tree } = await mountShell(env);
    await goPlaylists(tree);
    await press(tree, 'new-playlist');
    await press(tree, 'name-cancel');
    expect(host(tree, 'new-playlist-sheet')).toHaveLength(0);
    expect(await env.service.list()).toEqual([]);
  });

  it('offers New playlist in the top bar menu on this tab only', async () => {
    const env = await setup(['a']);
    const spy = jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation((_o, cb) => cb(0));
    const { tree } = await mountShell(env);
    await goLibrary(tree);
    await press(tree, 'menu-button');
    expect(spy.mock.calls[0][0].options).toEqual([
      'Rescan library',
      'Open Sangeet folder in Files',
      'Cancel',
    ]);
    await goPlaylists(tree);
    await press(tree, 'menu-button');
    expect(spy.mock.calls[1][0].options[0]).toBe('New playlist');
    expect(host(tree, 'new-playlist-sheet')).toHaveLength(1);
  });
});

describe('Add to playlist (E05-REQ-07 to 12)', () => {
  const longPress = async (tree: Tree, index = 0) => {
    const rows = pressables(tree, 'song-row');
    await act(async () => {
      rows[index].props.onLongPress();
    });
  };

  it('adds from the song menu, marks it, and blocks a duplicate', async () => {
    const env = await setup(['a', 'b']);
    await createPlaylist(env, 'Mix');
    const spy = alertSpy();
    const { tree } = await mountShell(env);
    await goLibrary(tree);
    await longPress(tree);
    expect(alertButtons(spy).map(b => b.text)).toEqual([
      'Play next',
      'Add to queue',
      'Add to playlist',
      'Cancel',
    ]);
    await tapAlert(spy, 'Add to playlist');
    expect(host(tree, 'add-to-playlist-sheet')).toHaveLength(1);
    expect(pressables(tree, 'sheet-new-playlist')).toHaveLength(1);
    expect(pressables(tree, 'sheet-playlist')[0].props.accessibilityLabel).toBe(
      'Mix, 0 songs',
    );
    await press(tree, 'sheet-playlist');
    expect(host(tree, 'add-to-playlist-sheet')).toHaveLength(0);
    expect(toast(tree)).toEqual(['Added to Mix']);

    await longPress(tree);
    await tapAlert(spy, 'Add to playlist');
    expect(text(host(tree, 'sheet-added')[0])).toBe('\u2713 Added');
    await press(tree, 'sheet-playlist');
    expect(toast(tree)).toEqual(['Already in this playlist']);
    const detail = await env.service.detail(1);
    expect(detail?.entries).toHaveLength(1);
  });

  it('creates a playlist from a song: subtitle, then "with 1 song"', async () => {
    const env = await setup(['a']);
    const spy = alertSpy();
    const { tree } = await mountShell(env);
    await goLibrary(tree);
    await longPress(tree);
    await tapAlert(spy, 'Add to playlist');
    await press(tree, 'sheet-new-playlist');
    expect(text(host(tree, 'name-sheet-subtitle')[0])).toBe(
      '\u201Ca\u201D will be added to it.',
    );
    await type(tree, 'playlist-name-input', 'Fresh');
    await press(tree, 'name-confirm');
    expect(toast(tree)).toEqual(['Created \u201CFresh\u201D with 1 song']);
    expect((await env.service.detail(1))?.entries.map(e => e.trackId)).toEqual([
      'a.mp3',
    ]);
  });

  it('does not offer Add to playlist on an unavailable song', async () => {
    const env = await setup(['a']);
    const spy = alertSpy();
    const { tree } = await mountShell(env);
    // The same list with the file gone, as a scan in progress would show it.
    await goLibrary(tree);
    await act(async () => {
      tree.update(
        <AppShell
          songs={env.songs.map(s => ({ ...s, available: false }))}
          scan={scanState}
          nowPlaying={new NowPlayingStore()}
          playlists={env.service}
          onRescan={jest.fn()}
          onOpenFiles={jest.fn()}
        />,
      );
    });
    expect(pressables(tree, 'song-row')[0].props.onLongPress).toBeUndefined();
    expect(spy).not.toHaveBeenCalled();
  });

  it('adds every available song of an album: "Added 2, 1 already in playlist"', async () => {
    const env = await setup(['a', 'b', 'c', 'd'], {
      b: { album: 'Other' },
    });
    await createPlaylist(env, 'Mix', ['a.mp3']);
    const { tree } = await mountShell(env);
    await goLibrary(tree);
    await press(tree, 'segment-albums');
    await act(async () => {
      pressables(tree, 'album-card')[0].props.onPress();
    });
    await settle();
    // First card is "Album" (a, c, d); b sits on "Other".
    await press(tree, 'page-add-all');
    await press(tree, 'sheet-playlist');
    expect(toast(tree)).toEqual(['Added 2, 1 already in playlist']);
    expect((await env.service.detail(1))?.entries.map(e => e.trackId)).toEqual([
      'a.mp3',
      'c.mp3',
      'd.mp3',
    ]);
  });

  it('the Now Playing + Playlist button opens the sheet above the player', async () => {
    const env = await setup(['a']);
    await createPlaylist(env, 'Mix');
    const store = new NowPlayingStore();
    store.playFrom(env.songs, 'a.mp3');
    let tree!: Tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <PlaylistProvider service={env.service} library={env.songs}>
          <NowPlayingScreen
            visible
            store={store}
            song={env.songs[0]}
            onCollapse={jest.fn()}
            onBrowse={jest.fn()}
          />
        </PlaylistProvider>,
      );
    });
    mounted.push(tree);
    await settle();
    await press(tree, 'np-playlist');
    expect(host(tree, 'add-to-playlist-sheet')).toHaveLength(1);
    await press(tree, 'sheet-playlist');
    expect(toast(tree)).toEqual(['Added to Mix']);
    expect((await env.service.detail(1))?.entries).toHaveLength(1);
  });

  it('hides + Playlist without playlists wired, and for a missing file', async () => {
    const env = await setup(['a']);
    const store = new NowPlayingStore();
    store.playFrom(env.songs, 'a.mp3');
    let tree!: Tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <NowPlayingScreen
          visible
          store={store}
          song={env.songs[0]}
          onCollapse={jest.fn()}
          onBrowse={jest.fn()}
        />,
      );
    });
    mounted.push(tree);
    expect(host(tree, 'np-playlist')).toHaveLength(0);
    await act(async () => {
      tree.update(
        <PlaylistProvider service={env.service} library={env.songs}>
          <NowPlayingScreen
            visible
            store={store}
            song={{ ...env.songs[0], available: false }}
            onCollapse={jest.fn()}
            onBrowse={jest.fn()}
          />
        </PlaylistProvider>,
      );
    });
    expect(host(tree, 'np-playlist')).toHaveLength(0);
  });
});

async function openDetail(tree: Tree, index = 0) {
  await goPlaylists(tree);
  await press(tree, 'playlist-row', index);
}

describe('playlist detail (E05-REQ-14 to 19, 28 to 31, 37)', () => {
  it('shows the header with counts excluding missing songs, rows and an unavailable row', async () => {
    const env = await setup(['a', 'b', 'c']);
    await createPlaylist(env, 'Road trip', ['a.mp3', 'b.mp3', 'c.mp3']);
    await env.repo.removeTracks(['b.mp3']);
    const { tree } = await mountShell(env);
    await openDetail(tree);
    expect(text(host(tree, 'playlist-title')[0])).toBe('Road trip');
    expect(text(host(tree, 'playlist-summary')[0])).toBe(
      '2 songs \u00B7 7 min',
    );
    expect(text(host(tree, 'playlist-unavailable')[0])).toBe('1 unavailable');
    const rows = pressables(tree, 'entry-row');
    expect(rows.map(r => r.props.accessibilityLabel)).toEqual([
      'a, Artist, 3 minutes 25 seconds',
      'b, unavailable',
      'c, Artist, 3 minutes 25 seconds',
    ]);
    expect(text(host(tree, 'unavailable-label')[0])).toBe('Unavailable');
    // Only available rows have a menu.
    expect(pressables(tree, 'entry-menu')).toHaveLength(2);
    expect(pressables(tree, 'add-songs')).toHaveLength(1);
    expect(host(tree, 'playlist-cover').length).toBeGreaterThan(0);
  });

  it('plays from the tapped song and skips unavailable rows; Play and Shuffle start it', async () => {
    const env = await setup(['a', 'b', 'c']);
    await createPlaylist(env, 'Mix', ['a.mp3', 'b.mp3', 'c.mp3']);
    await env.repo.removeTracks(['b.mp3']);
    const { tree, store } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'entry-row', 2);
    expect(store.getState()).toMatchObject({
      queue: ['a.mp3', 'c.mp3'],
      currentId: 'c.mp3',
      playing: true,
    });
    await press(tree, 'page-play');
    expect(store.getState()).toMatchObject({
      queue: ['a.mp3', 'c.mp3'],
      currentId: 'a.mp3',
    });
    await press(tree, 'page-shuffle');
    expect([...store.getState().queue].sort()).toEqual(['a.mp3', 'c.mp3']);
  });

  it('tapping an unavailable row offers Remove and OK', async () => {
    const env = await setup(['a', 'b']);
    const id = await createPlaylist(env, 'Mix', ['a.mp3', 'b.mp3']);
    await env.repo.removeTracks(['b.mp3']);
    const spy = alertSpy();
    const { tree, store } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'entry-row', 1);
    expect(spy.mock.calls[0][1]).toBe(
      'File not found. It may have been deleted or renamed.',
    );
    expect(alertButtons(spy).map(b => b.text)).toEqual(['Remove', 'OK']);
    expect(store.getState().currentId).toBeNull();
    await tapAlert(spy, 'Remove');
    expect((await env.service.detail(id))?.entries.map(e => e.trackId)).toEqual(
      ['a.mp3'],
    );
    expect(pressables(tree, 'entry-row')).toHaveLength(1);
  });

  it('an empty playlist shows the copy, disables Play and Shuffle and hides Edit', async () => {
    const env = await setup(['a']);
    await createPlaylist(env, 'Empty');
    const { tree } = await mountShell(env);
    await openDetail(tree);
    expect(text(host(tree, 'playlist-empty')[0])).toBe(
      'No songs yet|Add songs from your library to build this playlist.',
    );
    expect(pressables(tree, 'page-play')[0].props.disabled).toBe(true);
    expect(pressables(tree, 'page-shuffle')[0].props.disabled).toBe(true);
    expect(pressables(tree, 'playlist-edit')).toHaveLength(0);
    expect(pressables(tree, 'add-songs')).toHaveLength(1);
  });

  it('an all-unavailable playlist says Play and Shuffle are off', async () => {
    const env = await setup(['a']);
    await createPlaylist(env, 'Gone', ['a.mp3']);
    await env.repo.removeTracks(['a.mp3']);
    const { tree } = await mountShell(env);
    await openDetail(tree);
    expect(text(host(tree, 'playlist-all-unavailable')[0])).toBe(
      'None of these files can be found, so Play and Shuffle are off.',
    );
    expect(pressables(tree, 'page-play')[0].props.disabled).toBe(true);
    expect(pressables(tree, 'page-shuffle')[0].props.disabled).toBe(true);
    expect(host(tree, 'playlist-empty')).toHaveLength(0);
  });

  it('shows a returning file as playable again without a second entry', async () => {
    const env = await setup(['a']);
    await createPlaylist(env, 'Mix', ['a.mp3']);
    await env.repo.removeTracks(['a.mp3']);
    const { tree, rerender } = await mountShell(env);
    await openDetail(tree);
    expect(host(tree, 'unavailable-label')).toHaveLength(1);
    await env.repo.upsertTracks([row('a')]);
    await rerender(await env.repo.listSongs());
    await settle();
    expect(host(tree, 'unavailable-label')).toHaveLength(0);
    expect(pressables(tree, 'entry-row')).toHaveLength(1);
  });

  it('the row menu has the contract entries and Remove keeps the file', async () => {
    const env = await setup(['a', 'b']);
    const id = await createPlaylist(env, 'Mix', ['a.mp3', 'b.mp3']);
    const spy = alertSpy();
    const { tree, store } = await mountShell(env);
    const added = jest.spyOn(store, 'addToQueue');
    await openDetail(tree);
    await press(tree, 'entry-menu');
    expect(spy.mock.calls[0][1]).toBe(
      'Removes it here only. The file stays on your iPhone.',
    );
    expect(alertButtons(spy).map(b => b.text)).toEqual([
      'Play next',
      'Add to queue',
      'Add to another playlist',
      'Remove from this playlist',
      'Cancel',
    ]);
    await tapAlert(spy, 'Add to queue');
    expect(added.mock.calls[0][0].map(x => x.trackId)).toEqual(['a.mp3']);
    await press(tree, 'entry-menu');
    await tapAlert(spy, 'Add to another playlist');
    expect(host(tree, 'add-to-playlist-sheet')).toHaveLength(1);
    await press(tree, 'sheet-cancel');
    await press(tree, 'entry-menu');
    await tapAlert(spy, 'Remove from this playlist');
    expect((await env.service.detail(id))?.entries.map(e => e.trackId)).toEqual(
      ['b.mp3'],
    );
    expect((await env.repo.listSongs()).map(s => s.trackId)).toContain('a.mp3');
  });
});

describe('edit mode (E05-REQ-25 to 27, 37)', () => {
  it('shows minus and handle, ignores row taps, reorders at once and says Order saved', async () => {
    const env = await setup(['a', 'b', 'c']);
    const id = await createPlaylist(env, 'Mix', ['a.mp3', 'b.mp3', 'c.mp3']);
    const { tree, store } = await mountShell(env);
    await openDetail(tree);
    expect(host(tree, 'entry-handle')).toHaveLength(0);
    await press(tree, 'playlist-edit');
    expect(host(tree, 'entry-handle')).toHaveLength(3);
    expect(pressables(tree, 'entry-remove')[0].props.accessibilityLabel).toBe(
      'Remove a from playlist',
    );
    expect(text(pressables(tree, 'playlist-edit')[0])).toBe('Done');
    await press(tree, 'entry-row', 0);
    expect(store.getState().currentId).toBeNull();

    const first = pressables(tree, 'entry-row').find(r =>
      r.props.accessibilityLabel.startsWith('a,'),
    )!;
    expect(first.props.accessibilityActions).toEqual([
      { name: 'down', label: 'Move down' },
    ]);
    await act(async () => {
      first.props.onAccessibilityAction({
        nativeEvent: { actionName: 'down' },
      });
    });
    await settle();
    expect(shown(tree)).toEqual(['b.mp3', 'a.mp3', 'c.mp3']);
    expect(toast(tree)).toEqual(['Order saved']);
    expect((await env.service.detail(id))?.entries.map(e => e.trackId)).toEqual(
      ['b.mp3', 'a.mp3', 'c.mp3'],
    );
    const last = pressables(tree, 'entry-row').find(r =>
      r.props.accessibilityLabel.startsWith('c,'),
    )!;
    expect(last.props.accessibilityActions).toEqual([
      { name: 'up', label: 'Move up' },
    ]);
    await press(tree, 'playlist-edit');
    expect(host(tree, 'entry-handle')).toHaveLength(0);
  });

  it('dropping a dragged row saves the slot under it', async () => {
    const env = await setup(['a', 'b', 'c']);
    const id = await createPlaylist(env, 'Mix', ['a.mp3', 'b.mp3', 'c.mp3']);
    const { tree } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'playlist-edit');
    const rowA = tree.root.find(
      n => n.props.entry?.trackId === 'a.mp3' && n.props.onDragEnd,
    );
    // Dragged two rows down: it lands last.
    await act(async () => {
      rowA.props.onDragEnd(rowA.props.entry, 130);
    });
    await settle();
    expect((await env.service.detail(id))?.entries.map(e => e.trackId)).toEqual(
      ['b.mp3', 'c.mp3', 'a.mp3'],
    );
    // A tap on the handle (no real movement) changes nothing.
    await act(async () => {
      rowA.props.onDragEnd(rowA.props.entry, 1);
    });
    expect(shown(tree)).toEqual(['b.mp3', 'c.mp3', 'a.mp3']);
  });

  it('a reorder while the playlist plays leaves the queue alone', async () => {
    const env = await setup(['a', 'b', 'c']);
    await createPlaylist(env, 'Mix', ['a.mp3', 'b.mp3', 'c.mp3']);
    const { tree, store } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'page-play');
    const queue = store.getState().queue;
    await press(tree, 'playlist-edit');
    await act(async () => {
      pressables(tree, 'entry-row')[0].props.onAccessibilityAction({
        nativeEvent: { actionName: 'down' },
      });
    });
    await settle();
    expect(store.getState().queue).toEqual(queue);
  });

  it('the red minus removes the entry', async () => {
    const env = await setup(['a', 'b']);
    const id = await createPlaylist(env, 'Mix', ['a.mp3', 'b.mp3']);
    const { tree } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'playlist-edit');
    await press(tree, 'entry-remove', 0);
    expect((await env.service.detail(id))?.entries.map(e => e.trackId)).toEqual(
      ['b.mp3'],
    );
  });

  it('leaves Edit when the last song is removed', async () => {
    const env = await setup(['a']);
    await createPlaylist(env, 'Mix', ['a.mp3']);
    const { tree } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'playlist-edit');
    await press(tree, 'entry-remove', 0);
    expect(pressables(tree, 'playlist-edit')).toHaveLength(0);
    expect(host(tree, 'playlist-empty')).toHaveLength(1);
  });
});

describe('rename and delete (E05-REQ-23, 24)', () => {
  it('renames with the name rules', async () => {
    const env = await setup(['a']);
    const id = await createPlaylist(env, 'Road trip', ['a.mp3']);
    sheetMenu(0);
    const { tree } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'playlist-menu');
    expect(host(tree, 'playlist-name-input')[0].props.value).toBe('Road trip');
    await type(tree, 'playlist-name-input', '  ');
    expect(pressables(tree, 'name-confirm')[0].props.disabled).toBe(true);
    expect(text(host(tree, 'name-error')[0])).toBe('Name can\u2019t be empty');
    await type(tree, 'playlist-name-input', '  Long drive ');
    await press(tree, 'name-confirm');
    expect(host(tree, 'rename-playlist-sheet')).toHaveLength(0);
    expect(text(host(tree, 'playlist-title')[0])).toBe('Long drive');
    expect((await env.service.detail(id))?.name).toBe('Long drive');
  });

  it('delete confirms with the contract copy, returns to the list and keeps playing', async () => {
    const env = await setup(['a', 'b']);
    await createPlaylist(env, 'Road trip', ['a.mp3', 'b.mp3']);
    sheetMenu(1);
    const spy = alertSpy();
    const { tree, store } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'page-play');
    await press(tree, 'playlist-menu');
    expect(spy.mock.calls[0][0]).toBe('Delete \u201CRoad trip\u201D?');
    expect(spy.mock.calls[0][1]).toBe(
      'The songs stay on your iPhone. Only the playlist is deleted.',
    );
    await tapAlert(spy, 'Delete');
    expect(host(tree, 'playlist-detail')).toHaveLength(0);
    expect(pressables(tree, 'playlist-row')).toHaveLength(0);
    expect(store.getState()).toMatchObject({
      queue: ['a.mp3', 'b.mp3'],
      playing: true,
    });
    expect((await env.repo.listSongs()).length).toBe(2);
  });

  it('Cancel on the delete confirm changes nothing', async () => {
    const env = await setup(['a']);
    await createPlaylist(env, 'Keep', ['a.mp3']);
    sheetMenu(1);
    const spy = alertSpy();
    const { tree } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'playlist-menu');
    await tapAlert(spy, 'Cancel').catch(() => undefined);
    expect(await env.service.list()).toHaveLength(1);
  });
});

describe('Add songs picker (E05-REQ-20 to 22)', () => {
  it('greys held songs, enables Add (N) after a pick and reports the result', async () => {
    const env = await setup(['a', 'b', 'c', 'd']);
    const id = await createPlaylist(env, 'Mix', ['a.mp3']);
    const { tree } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'add-songs');
    expect(host(tree, 'add-songs-picker')).toHaveLength(1);
    expect(pressables(tree, 'picker-add')[0].props.disabled).toBe(true);
    const rows = pressables(tree, 'picker-row');
    expect(rows).toHaveLength(4);
    expect(rows[0].props.disabled).toBe(true);
    expect(rows[0].props.accessibilityLabel).toBe(
      'a, already in this playlist, unavailable to select',
    );
    expect(text(rows[0])).toContain('In playlist');
    expect(rows[0].props.accessibilityRole).toBe('checkbox');
    // A held row cannot be selected.
    await press(tree, 'picker-row', 0);
    expect(pressables(tree, 'picker-add')[0].props.disabled).toBe(true);
    await press(tree, 'picker-row', 1);
    await press(tree, 'picker-row', 2);
    expect(host(tree, 'picker-check-on')).toHaveLength(2);
    expect(pressables(tree, 'picker-add')[0].props.accessibilityLabel).toBe(
      'Add (2)',
    );
    await press(tree, 'picker-row', 2);
    expect(pressables(tree, 'picker-add')[0].props.accessibilityLabel).toBe(
      'Add (1)',
    );
    await press(tree, 'picker-row', 3);
    await press(tree, 'picker-add');
    expect(host(tree, 'add-songs-picker')).toHaveLength(0);
    expect(toast(tree)).toEqual(['Added 2 to Mix']);
    expect((await env.service.detail(id))?.entries.map(e => e.trackId)).toEqual(
      ['a.mp3', 'b.mp3', 'd.mp3'],
    );
    expect(pressables(tree, 'entry-row')).toHaveLength(3);
  });

  it('searches the library and never lists an unavailable song', async () => {
    const env = await setup(['apple', 'banana', 'cherry']);
    await createPlaylist(env, 'Mix');
    const { tree } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'add-songs');
    await type(tree, 'picker-search', 'ban');
    expect(pressables(tree, 'picker-row')).toHaveLength(1);
    await type(tree, 'picker-search', '');
    expect(pressables(tree, 'picker-row')).toHaveLength(3);
    await press(tree, 'picker-cancel');
    expect(host(tree, 'add-songs-picker')).toHaveLength(0);
    // A song missing from the library list is not in the picker.
    await act(async () => {
      tree.update(
        <AppShell
          songs={env.songs.filter(s => s.trackId !== 'banana.mp3')}
          scan={scanState}
          nowPlaying={new NowPlayingStore()}
          playlists={env.service}
          onRescan={jest.fn()}
          onOpenFiles={jest.fn()}
        />,
      );
    });
    await press(tree, 'add-songs');
    expect(pressables(tree, 'picker-row')).toHaveLength(2);
  });
});

describe('review fixes', () => {
  it('cuts typed names at 60 code points so an emoji name can reach 60', async () => {
    const env = await setup(['a']);
    const { tree } = await mountShell(env);
    await goPlaylists(tree);
    await press(tree, 'new-playlist');
    await type(tree, 'playlist-name-input', '\u{1F3B5}'.repeat(70));
    expect(
      Array.from(host(tree, 'playlist-name-input')[0].props.value),
    ).toHaveLength(60);
    await type(tree, 'playlist-name-input', 'x'.repeat(70));
    expect(host(tree, 'playlist-name-input')[0].props.value).toHaveLength(60);
  });

  it('shows the error again after the name is cleared', async () => {
    const env = await setup(['a']);
    const { tree } = await mountShell(env);
    await goPlaylists(tree);
    await press(tree, 'new-playlist');
    await type(tree, 'playlist-name-input', 'Hi');
    expect(host(tree, 'name-error')).toHaveLength(0);
    await type(tree, 'playlist-name-input', '');
    expect(host(tree, 'name-error')).toHaveLength(1);
  });

  it('routes toasts to the shell once Now Playing collapses and drops its sheet', async () => {
    const env = await setup(['a']);
    await createPlaylist(env, 'Mix');
    const store = new NowPlayingStore();
    store.playFrom(env.songs, 'a.mp3');
    let tree!: Tree;
    const render = (visible: boolean) => (
      <PlaylistProvider service={env.service} library={env.songs}>
        <NowPlayingScreen
          visible={visible}
          store={store}
          song={env.songs[0]}
          onCollapse={jest.fn()}
          onBrowse={jest.fn()}
        />
      </PlaylistProvider>
    );
    await act(async () => {
      tree = ReactTestRenderer.create(render(true));
    });
    mounted.push(tree);
    await settle();
    await press(tree, 'np-playlist');
    expect(host(tree, 'add-to-playlist-sheet')).toHaveLength(1);
    await act(async () => tree.update(render(false)));
    await settle();
    expect(host(tree, 'add-to-playlist-sheet')).toHaveLength(0);
    // Reopened: no stuck sheet, and a toast after a player action still shows.
    await act(async () => tree.update(render(true)));
    expect(host(tree, 'add-to-playlist-sheet')).toHaveLength(0);
    await press(tree, 'np-playlist');
    await press(tree, 'sheet-playlist');
    expect(toast(tree)).toEqual(['Added to Mix']);
  });

  it('shows the toast on the shell layer when the player is not open', async () => {
    const env = await setup(['a', 'b']);
    await createPlaylist(env, 'Mix', ['a.mp3', 'b.mp3']);
    const { tree } = await mountShell(env);
    await openDetail(tree);
    await press(tree, 'playlist-edit');
    await act(async () => {
      pressables(tree, 'entry-row')[0].props.onAccessibilityAction({
        nativeEvent: { actionName: 'down' },
      });
    });
    await settle();
    expect(toast(tree)).toEqual(['Order saved']);
  });

  it('tells the listener when a save fails and keeps the sheet open', async () => {
    const env = await setup(['a']);
    await createPlaylist(env, 'Mix');
    const spy = alertSpy();
    const { tree } = await mountShell(env);
    await goLibrary(tree);
    await act(async () => {
      pressables(tree, 'song-row')[0].props.onLongPress();
    });
    await tapAlert(spy, 'Add to playlist');
    jest
      .spyOn(env.service, 'addToPlaylist')
      .mockRejectedValue(new Error('disk'));
    await press(tree, 'sheet-playlist');
    expect(toast(tree)).toEqual(['Couldn\u2019t save. Try again.']);
    expect(host(tree, 'add-to-playlist-sheet')).toHaveLength(1);
    // New playlist failing keeps the name sheet.
    await press(tree, 'sheet-new-playlist');
    jest.spyOn(env.service, 'create').mockRejectedValue(new Error('disk'));
    await type(tree, 'playlist-name-input', 'X');
    await press(tree, 'name-confirm');
    expect(host(tree, 'new-playlist-sheet')).toHaveLength(1);
    expect(toast(tree)).toEqual(['Couldn\u2019t save. Try again.']);
  });

  it('a failed remove or delete shows the error instead of rejecting', async () => {
    const env = await setup(['a']);
    await createPlaylist(env, 'Mix', ['a.mp3']);
    sheetMenu(1);
    const spy = alertSpy();
    const { tree } = await mountShell(env);
    await openDetail(tree);
    jest.spyOn(env.service, 'removeSong').mockRejectedValue(new Error('disk'));
    jest.spyOn(env.service, 'delete').mockRejectedValue(new Error('disk'));
    await press(tree, 'entry-menu');
    await tapAlert(spy, 'Remove from this playlist');
    expect(toast(tree)).toEqual(['Couldn\u2019t save. Try again.']);
    await press(tree, 'playlist-menu');
    await tapAlert(spy, 'Delete');
    expect(host(tree, 'playlist-detail')).toHaveLength(1);
  });

  it('does not reload a hidden pane on library changes, and catches up when shown', async () => {
    const env = await setup(['a', 'b']);
    await createPlaylist(env, 'Mix', ['a.mp3']);
    const list = jest.spyOn(env.service, 'list');
    const { tree, rerender } = await mountShell(env);
    await goPlaylists(tree);
    await goLibrary(tree);
    const before = list.mock.calls.length;
    await rerender([...env.songs]);
    await rerender([...env.songs]);
    expect(list.mock.calls.length).toBe(before);
    await goPlaylists(tree);
    expect(list.mock.calls.length).toBe(before + 1);
  });

  it('an unavailable row shows a grey tile, not the brand cover', async () => {
    const env = await setup(['a']);
    await createPlaylist(env, 'Mix', ['a.mp3']);
    await env.repo.removeTracks(['a.mp3']);
    const { tree } = await mountShell(env);
    await openDetail(tree);
    expect(host(tree, 'unavailable-tile')).toHaveLength(1);
    expect(
      pressables(tree, 'entry-row')[0].findAll(
        n => n.props.testID === 'cover-placeholder',
      ),
    ).toHaveLength(0);
  });

  it('lets VoiceOver dismiss a sheet with the escape gesture', async () => {
    const env = await setup(['a']);
    const { tree } = await mountShell(env);
    await goPlaylists(tree);
    await press(tree, 'new-playlist');
    await act(async () => {
      host(tree, 'new-playlist-sheet')[0].props.onAccessibilityEscape();
    });
    expect(host(tree, 'new-playlist-sheet')).toHaveLength(0);
  });
});
