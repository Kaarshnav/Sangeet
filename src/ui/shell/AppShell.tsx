import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import type { ScanState } from '../../domain/services/ScanService';
import { SongsScreen } from '../songs/SongsScreen';
import { useNowPlaying } from '../songs/useNowPlaying';
import { useTheme } from '../theme';
import { Dock } from './Dock';
import { LibrarySegments } from './LibrarySegments';
import { TopBar } from './TopBar';
import {
  INITIAL_TAB,
  SEGMENTS,
  TABS,
  type SegmentKey,
  type TabKey,
} from './tabs';

interface Props {
  songs: LibrarySong[];
  scan: ScanState;
  nowPlaying: NowPlayingStore;
  onRescan: () => void;
  onOpenFiles: () => void;
}

function Placeholder({ testID, text }: { testID: string; text: string }) {
  const theme = useTheme();
  return (
    <View testID={testID} style={styles.placeholder}>
      <Text style={[styles.placeholderText, { color: theme.inkSecondary }]}>
        {text}
      </Text>
    </View>
  );
}

/**
 * Top bar, four tab panes and the dock. Every pane stays mounted and is only
 * hidden, so a tab keeps its scroll position (REQ-07).
 */
export function AppShell({
  songs,
  scan,
  nowPlaying,
  onRescan,
  onOpenFiles,
}: Props) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const [tab, setTab] = useState<TabKey>(INITIAL_TAB);
  const [segment, setSegment] = useState<SegmentKey>('songs');
  const np = useNowPlaying(nowPlaying);
  const current = np.currentId
    ? songs.find(s => s.trackId === np.currentId) ?? null
    : null;
  useEffect(() => nowPlaying.prune(songs), [songs, nowPlaying]);
  // Banner only once a scan runs longer than a second, so quick scans do not shift the list.
  const scanning = scan.phase === 'scanning' && scan.showProgress;
  const progress = scanning ? scan.progress : null;
  const title = TABS.find(t => t.key === tab)?.label ?? '';
  const pane = (k: TabKey) => [styles.pane, tab !== k && styles.hidden];

  return (
    <View
      testID="app-shell"
      style={[styles.flex, { backgroundColor: theme.page }]}
    >
      <TopBar
        isHome={tab === 'home'}
        title={title}
        onHome={() => setTab('home')}
        onRescan={onRescan}
        onOpenFiles={onOpenFiles}
      />
      <View style={styles.flex}>
        <View testID="pane-home" style={pane('home')}>
          <Placeholder testID="home-slot" text="Home is coming soon." />
        </View>
        <View testID="pane-library" style={pane('library')}>
          <LibrarySegments active={segment} onSelect={setSegment} />
          {SEGMENTS.map(s => (
            <View
              key={s.key}
              style={[styles.pane, segment !== s.key && styles.hidden]}
            >
              {s.key === 'songs' ? (
                <SongsScreen
                  songs={songs}
                  nowPlaying={nowPlaying}
                  scanning={scanning}
                  progress={progress}
                />
              ) : (
                <Placeholder
                  testID={`${s.key}-slot`}
                  text={`${s.label} are coming soon.`}
                />
              )}
            </View>
          ))}
        </View>
        <View testID="pane-playlists" style={pane('playlists')}>
          <Placeholder
            testID="playlists-slot"
            text="Playlists are coming soon."
          />
        </View>
        <View testID="pane-search" style={pane('search')}>
          <Placeholder testID="search-slot" text="Search is coming soon." />
        </View>
      </View>
      <Dock
        active={tab}
        onSelect={setTab}
        song={current}
        playing={np.playing}
        compact={width > height}
        onTogglePlay={() => nowPlaying.togglePlaying()}
        onNext={() => nowPlaying.next()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pane: { flex: 1 },
  hidden: { display: 'none' },
  placeholderText: { fontSize: 17 },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
});
