import ReactTestRenderer, {
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';
import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import {
  PlaybackNotice,
  UnplayableRegistry,
  MESSAGE_SKIPPED,
} from '../src/domain/services/playbackSignals';
import { PlaybackToast } from '../src/ui/shell/PlaybackToast';
import { SongRow } from '../src/ui/songs/SongRow';
import { UnplayableProvider } from '../src/ui/songs/UnplayableContext';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, fontScale: 1, scale: 3 }),
}));

const song: LibrarySong = {
  trackId: 'bad.mp3',
  title: 'Bad',
  artist: 'Artist',
  album: 'Album',
  durationMs: 1000,
  artPath: null,
  available: true,
};

const mounted: Tree[] = [];
afterEach(() => {
  jest.useRealTimers();
  ReactTestRenderer.act(() => mounted.splice(0).forEach(t => t.unmount()));
});

const byId = (tree: Tree, id: string) =>
  tree.root.findAll(n => n.props.testID === id && typeof n.type === 'string');

async function render(node: React.ReactElement) {
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(node);
  });
  mounted.push(tree);
  return tree;
}

describe('unplayable marker (E04-REQ-22)', () => {
  it('shows a warning icon only on a song that failed, and says so', async () => {
    const registry = new UnplayableRegistry();
    const tree = await render(
      <UnplayableProvider registry={registry}>
        <SongRow
          song={song}
          current={false}
          playing={false}
          onPress={() => {}}
        />
      </UnplayableProvider>,
    );
    expect(byId(tree, 'unplayable-icon')).toHaveLength(0);
    await ReactTestRenderer.act(async () => registry.add('bad.mp3'));
    expect(byId(tree, 'unplayable-icon')).toHaveLength(1);
    const row = tree.root.findByProps({ testID: 'song-row' });
    expect(row.props.accessibilityLabel).toContain('could not be played');
  });

  it('a list without a provider shows no icon', async () => {
    const tree = await render(
      <SongRow
        song={song}
        current={false}
        playing={false}
        onPress={() => {}}
      />,
    );
    expect(byId(tree, 'unplayable-icon')).toHaveLength(0);
  });
});

describe('playback toast (E04-REQ-19)', () => {
  it('shows the message and hides it after a few seconds', async () => {
    jest.useFakeTimers();
    const notice = new PlaybackNotice();
    const tree = await render(<PlaybackToast notice={notice} />);
    expect(byId(tree, 'playback-toast')).toHaveLength(0);
    await ReactTestRenderer.act(async () => notice.show(MESSAGE_SKIPPED));
    expect(JSON.stringify(tree.toJSON())).toContain(
      'Skipped to the next track.',
    );
    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(4500);
    });
    expect(byId(tree, 'playback-toast')).toHaveLength(0);
  });
});
