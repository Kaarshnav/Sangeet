import ReactTestRenderer, {
  type ReactTestRenderer as Tree,
} from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import {
  EmptyState,
  FILES_FALLBACK_NOTE,
  ScanningScreen,
} from '../src/ui/EmptyState';
import { HomeScreen } from '../src/ui/HomeScreen';
import type { ScanState } from '../src/domain/services/ScanService';
import { selectHomeScreen } from '../src/domain/services/homeScreen';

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

const render = async (el: React.ReactElement) => {
  let tree!: Tree;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(el);
  });
  return tree;
};

const host = (tree: Tree, id: string) =>
  tree.root.findAll(n => n.props.testID === id && typeof n.type === 'string');

const texts = (tree: Tree) =>
  tree.root
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n =>
      n.children
        .flat()
        .map(c => (typeof c === 'string' ? c : ''))
        .join(''),
    );

describe('empty state content (E02-REQ-19, 20, 22)', () => {
  it('shows the contract copy', async () => {
    const tree = await render(
      <EmptyState variant="empty" onOpenFiles={async () => true} />,
    );
    const all = JSON.stringify(tree.toJSON());
    for (const copy of [
      'Add your music to Sangeet',
      'Play the songs stored on your iPhone. No account, no internet.',
      'Send songs to your iPhone',
      'AirDrop',
      ': Send songs from a Mac or iPhone.',
      'Mac with a cable',
      ': Drag songs in through Finder.',
      'Copy into the Sangeet folder',
      ': Files › On My iPhone › Sangeet',
      'Open Files app',
      'Plays MP3, M4A and FLAC',
    ]) {
      expect(all).toContain(copy);
    }
    expect(host(tree, 'files-fallback')).toHaveLength(0);
  });

  it('shows the unsupported copy with the contract format line', async () => {
    const tree = await render(
      <EmptyState variant="unsupported" onOpenFiles={async () => true} />,
    );
    const all = JSON.stringify(tree.toJSON());
    expect(all).toContain('No supported music found');
    expect(all).toContain(
      "Sangeet found files it can't play. It plays MP3, M4A and FLAC.",
    );
    expect(all).toContain('Not supported: OGG, WMA, Opus');
    expect(all).not.toContain('Add your music to Sangeet');
    expect(all).not.toContain('Plays MP3, M4A and FLAC"');
  });
});

describe('Open Files button (E02-REQ-23, 24)', () => {
  const press = async (tree: Tree) => {
    const button = tree.root.findByProps({ accessibilityRole: 'button' });
    await ReactTestRenderer.act(async () => {
      await button.props.onPress();
    });
  };

  it('calls the opener and keeps the button when Files opens', async () => {
    const open = jest.fn().mockResolvedValue(true);
    const tree = await render(
      <EmptyState variant="empty" onOpenFiles={open} />,
    );
    await press(tree);
    expect(open).toHaveBeenCalledTimes(1);
    expect(
      tree.root.findAllByProps({ accessibilityRole: 'button' }),
    ).not.toHaveLength(0);
  });

  it('hides the button and shows the fallback note when Files refuses', async () => {
    const tree = await render(
      <EmptyState variant="empty" onOpenFiles={async () => false} />,
    );
    await press(tree);
    expect(
      tree.root.findAllByProps({ accessibilityRole: 'button' }),
    ).toHaveLength(0);
    expect(texts(tree)).toContain(FILES_FALLBACK_NOTE);
    expect(FILES_FALLBACK_NOTE).toBe(
      "Couldn't open Files. Open it yourself and look under On My iPhone › Sangeet.",
    );
  });
});

describe('accessibility (E02-REQ-27, INV-6)', () => {
  it('scrolls, reads options 1 and 2 of 2, hides the mark and sizes the button', async () => {
    const tree = await render(
      <EmptyState variant="empty" onOpenFiles={async () => true} />,
    );
    expect(tree.root.findByProps({ testID: 'empty-state' })).toBeTruthy();
    const labels = tree.root
      .findAll(n => typeof n.props.accessibilityLabel === 'string')
      .map(n => n.props.accessibilityLabel as string);
    expect(labels.some(l => l.startsWith('Option 1 of 2. AirDrop'))).toBe(true);
    expect(
      labels.some(l => l.startsWith('Option 2 of 2. Mac with a cable')),
    ).toBe(true);
    const mark = tree.root.findByProps({ testID: 'empty-mark' });
    expect(mark.props.accessibilityElementsHidden).toBe(true);
    expect(mark.props.importantForAccessibility).toBe('no-hide-descendants');
    const button = tree.root.findByProps({ accessibilityRole: 'button' });
    expect(
      StyleSheet.flatten(button.props.style).minHeight,
    ).toBeGreaterThanOrEqual(44);
    expect(
      tree.root.findAllByProps({ accessibilityRole: 'header' }).length,
    ).toBeGreaterThan(0);
  });
});

describe('which screen shows (E02-REQ-19, 21, 25, 26)', () => {
  it('shows scanning, never the empty state, while a scan runs or before the first one ends', () => {
    expect(selectHomeScreen(0, scanState({ phase: 'scanning' }))).toBe(
      'scanning',
    );
    expect(selectHomeScreen(0, scanState({ hasCompleted: false }))).toBe(
      'scanning',
    );
  });

  it('shows empty, unsupported and library by song count', () => {
    expect(selectHomeScreen(0, scanState())).toBe('empty');
    expect(
      selectHomeScreen(0, scanState({ unsupportedFormats: ['OGG'] })),
    ).toBe('unsupported');
    expect(selectHomeScreen(1, scanState())).toBe('library');
    expect(selectHomeScreen(3, scanState({ phase: 'scanning' }))).toBe(
      'library',
    );
  });

  it('renders the scanning copy for an empty library during a scan', async () => {
    const tree = await render(
      <HomeScreen
        songs={[]}
        scan={scanState({ phase: 'scanning' })}
        onOpenFiles={async () => true}
      />,
    );
    const all = JSON.stringify(tree.toJSON());
    expect(all).toContain('Scanning your music…');
    expect(all).toContain("Songs will appear as they're found.");
    expect(all).not.toContain('Add your music to Sangeet');
  });

  it('swaps screens as songs appear and disappear, with no dock', async () => {
    const song = {
      trackId: 'a.mp3',
      title: 'A song',
      artist: 'Me',
      album: 'X',
      durationMs: 1,
      artPath: null,
      available: true,
    };
    const open = async () => true;
    const empty = await render(
      <HomeScreen songs={[]} scan={scanState()} onOpenFiles={open} />,
    );
    expect(host(empty, 'empty-state')).toHaveLength(1);
    const library = await render(
      <HomeScreen songs={[song]} scan={scanState()} onOpenFiles={open} />,
    );
    expect(host(library, 'library')).toHaveLength(1);
    expect(host(library, 'empty-state')).toHaveLength(0);
    expect(JSON.stringify(library.toJSON())).toContain('A song');
    await ReactTestRenderer.act(() => {
      library.update(
        <HomeScreen songs={[]} scan={scanState()} onOpenFiles={open} />,
      );
    });
    expect(host(library, 'empty-state')).toHaveLength(1);
  });

  it('shows scan progress in the library only when asked', async () => {
    const song = {
      trackId: 'a.mp3',
      title: 'A',
      artist: 'B',
      album: 'C',
      durationMs: 1,
      artPath: null,
      available: true,
    };
    const slow = scanState({
      phase: 'scanning',
      showProgress: true,
      progress: { done: 5, total: 9 },
    });
    const tree = await render(
      <HomeScreen songs={[song]} scan={slow} onOpenFiles={async () => true} />,
    );
    expect(JSON.stringify(tree.toJSON())).toContain('Scanning 5 of 9');
    const quick = await render(
      <HomeScreen
        songs={[song]}
        scan={scanState({ phase: 'scanning' })}
        onOpenFiles={async () => true}
      />,
    );
    expect(host(quick, 'scan-progress')).toHaveLength(0);
  });
});

describe('failed scan and zero-song progress (E02-REQ-10, 19)', () => {
  it('never shows the empty state after a failed scan, and Retry rescans', async () => {
    const failed = scanState({ hasCompleted: false, error: 'boom' });
    expect(selectHomeScreen(0, failed)).toBe('error');
    expect(selectHomeScreen(0, scanState({ error: 'boom' }))).toBe('error');
    const retry = jest.fn();
    const tree = await render(
      <HomeScreen
        songs={[]}
        scan={failed}
        onOpenFiles={async () => true}
        onRetry={retry}
      />,
    );
    expect(host(tree, 'empty-state')).toHaveLength(0);
    await ReactTestRenderer.act(() => {
      tree.root.findByProps({ accessibilityRole: 'button' }).props.onPress();
    });
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('shows progress on the scanning screen once a scan passes one second', async () => {
    const slow = scanState({
      phase: 'scanning',
      showProgress: true,
      progress: { done: 2, total: 8 },
    });
    const tree = await render(
      <HomeScreen songs={[]} scan={slow} onOpenFiles={async () => true} />,
    );
    expect(JSON.stringify(tree.toJSON())).toContain('Scanning 2 of 8');
    const quick = await render(
      <HomeScreen
        songs={[]}
        scan={scanState({ phase: 'scanning' })}
        onOpenFiles={async () => true}
      />,
    );
    expect(host(quick, 'scan-progress')).toHaveLength(0);
  });
});

test('ScanningScreen is one accessible element', async () => {
  const tree = await render(<ScanningScreen />);
  expect(
    tree.root.findByProps({ testID: 'scanning-screen' }).props.accessible,
  ).toBe(true);
});
