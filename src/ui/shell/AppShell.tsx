import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import type { PlaybackNotice } from '../../domain/services/playbackSignals';
import type { ScanState } from '../../domain/services/ScanService';
import { buildLibraryIndex } from '../../domain/services/browse';
import { cleanRecent } from '../../domain/services/home';
import type { PlaylistService } from '../../domain/services/PlaylistService';
import { AlbumPage } from '../browse/AlbumPage';
import { AlbumsScreen } from '../browse/AlbumsScreen';
import { ArtistPage } from '../browse/ArtistPage';
import { ArtistsScreen } from '../browse/ArtistsScreen';
import { HomeTab, type HomeChip } from '../home/HomeTab';
import { FoldersScreen } from '../browse/FoldersScreen';
import type { BrowseRoute } from '../browse/routes';
import { PlaylistProvider } from '../playlists/PlaylistContext';
import { PlaylistDetail } from '../playlists/PlaylistDetail';
import { PlaylistsTab } from '../playlists/PlaylistsTab';
import { usePlaylistActions } from '../playlists/playlistActions';
import { SearchScreen } from '../search/SearchScreen';
import { SongsScreen } from '../songs/SongsScreen';
import { SongMenuProvider } from '../songs/SongMenuContext';
import { useNowPlaying } from '../songs/useNowPlaying';
import { useTheme } from '../theme';
import { NowPlayingScreen } from '../player/NowPlayingScreen';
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
  /** Playback messages; shown at the top of the player too, which covers the app's own toast. */
  notice?: PlaybackNotice;
  /** Playlists (story 5.1); without it the Playlists tab stays a placeholder. */
  playlists?: PlaylistService;
  /** Extension points for later epics; absent means hidden or inert on Home. */
  home?: {
    recent?: LibrarySong[];
    positionMs?: number;
    onOpenNowPlaying?: () => void;
    onOpenFavourites?: () => void;
    now?: () => Date;
  };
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
export function AppShell(props: Props) {
  const body = <Shell {...props} />;
  return props.playlists ? (
    <PlaylistProvider service={props.playlists} library={props.songs}>
      {body}
    </PlaylistProvider>
  ) : (
    body
  );
}

function Shell({
  songs,
  scan,
  nowPlaying,
  onRescan,
  onOpenFiles,
  notice,
  playlists,
  home,
}: Props) {
  const theme = useTheme();
  const playlistActions = usePlaylistActions();
  // The playlist opened from the Playlists tab; it keeps the tab's pane (E05-REQ-14).
  const [playlistId, setPlaylistId] = useState<number | null>(null);
  const closePlaylist = useCallback(() => setPlaylistId(null), []);
  const { width, height } = useWindowDimensions();
  const [tab, setTab] = useState<TabKey>(INITIAL_TAB);
  const [segment, setSegment] = useState<SegmentKey>('songs');
  // Pages opened from Albums or Artists; they stay open while another tab is used.
  // Albums and Artists build their lists on first visit, then stay mounted for scroll memory.
  const [visited, setVisited] = useState<SegmentKey[]>(['songs']);
  const select = (k: SegmentKey) => {
    setSegment(k);
    setVisited(v => (v.includes(k) ? v : [...v, k]));
  };
  const [stack, setStack] = useState<BrowseRoute[]>([]);
  const [playerOpen, setPlayerOpen] = useState(false);
  const openPlayer = () => {
    setPlayerOpen(true);
    home?.onOpenNowPlaying?.();
  };
  const index = useMemo(() => buildLibraryIndex(songs), [songs]);
  const open = (r: BrowseRoute) => {
    setStack(st => [...st, r]);
    if (r.from) {
      setTab('library');
    }
  };
  // Back from a page opened in Search returns to Search, whatever is below it.
  const back = () => {
    const top = stack[stack.length - 1];
    if (top?.from) {
      setTab('search');
    }
    setStack(st => st.slice(0, -1));
  };
  const openChip = (chip: HomeChip) => {
    if (chip === 'favourites') {
      home?.onOpenFavourites?.();
      return;
    }
    select(chip);
    setStack([]);
    setTab('library');
  };
  const selectTab = (k: TabKey) => {
    if (k === 'library') {
      setStack(st =>
        st.some(r => r.from) ? st.map(r => ({ kind: r.kind, key: r.key })) : st,
      );
    }
    setTab(k);
  };
  const route = stack[stack.length - 1] ?? null;
  const album =
    route?.kind === 'album' ? index.albumByKey.get(route.key) : null;
  const artist =
    route?.kind === 'artist' ? index.artistByKey.get(route.key) : null;
  // A rescan can remove a page's songs: drop only routes whose target is gone,
  // and not while a scan runs (they may come back).
  const scanRunning = scan.phase === 'scanning';
  useEffect(() => {
    if (scanRunning) {
      return;
    }
    setStack(st => {
      const ok = st.filter(r =>
        r.kind === 'album'
          ? index.albumByKey.has(r.key)
          : index.artistByKey.has(r.key),
      );
      return ok.length === st.length ? st : ok;
    });
  }, [index, scanRunning]);
  const inPage = tab === 'library' && !!(album || artist);
  const np = useNowPlaying(nowPlaying);
  const homeRecent = home?.recent;
  const recent = useMemo(
    () => (homeRecent ? cleanRecent(homeRecent, songs) : undefined),
    [homeRecent, songs],
  );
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
    <SongMenuProvider store={nowPlaying}>
      <View
        testID="app-shell"
        style={[styles.flex, { backgroundColor: theme.page }]}
      >
        {tab === 'playlists' && playlistId !== null ? null : (
          <TopBar
            isHome={tab === 'home'}
            title={inPage ? '' : title}
            onHome={() => setTab('home')}
            onBack={inPage ? back : undefined}
            onRescan={onRescan}
            onOpenFiles={onOpenFiles}
            onNewPlaylist={
              tab === 'playlists' && playlistActions
                ? () => playlistActions.newPlaylist()
                : undefined
            }
          />
        )}
        <View style={styles.flex}>
          <View testID="pane-home" style={pane('home')}>
            <HomeTab
              current={current}
              positionMs={home?.positionMs}
              progressFrom={nowPlaying}
              recent={recent}
              active={tab === 'home'}
              favouritesEnabled={!!home?.onOpenFavourites}
              now={home?.now}
              onOpenChip={openChip}
              onOpenNowPlaying={openPlayer}
              onPlayRecent={(list, id) => nowPlaying.playFrom(list, id)}
            />
          </View>
          <View testID="pane-library" style={pane('library')}>
            <View style={[styles.pane, !!(album || artist) && styles.hidden]}>
              <LibrarySegments active={segment} onSelect={select} />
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
                  ) : !visited.includes(s.key) ? null : s.key === 'albums' ? (
                    <AlbumsScreen
                      albums={index.albums}
                      onOpen={key => open({ kind: 'album', key })}
                    />
                  ) : s.key === 'artists' ? (
                    <ArtistsScreen
                      artists={index.artists}
                      onOpen={key => open({ kind: 'artist', key })}
                    />
                  ) : (
                    <FoldersScreen
                      songs={songs}
                      nowPlaying={nowPlaying}
                      scanning={scanRunning}
                    />
                  )}
                </View>
              ))}
            </View>
            {album ? (
              <AlbumPage
                album={album}
                nowPlaying={nowPlaying}
                onOpenArtist={key => open({ kind: 'artist', key })}
              />
            ) : artist ? (
              <ArtistPage
                artist={artist}
                nowPlaying={nowPlaying}
                onOpenAlbum={key => open({ kind: 'album', key })}
              />
            ) : null}
          </View>
          <View testID="pane-playlists" style={pane('playlists')}>
            {playlists ? (
              playlistId !== null ? (
                <PlaylistDetail
                  key={playlistId}
                  service={playlists}
                  id={playlistId}
                  library={songs}
                  active={tab === 'playlists'}
                  nowPlaying={nowPlaying}
                  onBack={closePlaylist}
                  onClosed={closePlaylist}
                />
              ) : (
                <PlaylistsTab
                  service={playlists}
                  library={songs}
                  active={tab === 'playlists'}
                  onOpen={setPlaylistId}
                />
              )
            ) : (
              <Placeholder
                testID="playlists-slot"
                text="Playlists are coming soon."
              />
            )}
          </View>
          <View testID="pane-search" style={pane('search')}>
            <SearchScreen
              songs={songs}
              index={index}
              nowPlaying={nowPlaying}
              onOpenAlbum={key => open({ kind: 'album', key, from: 'search' })}
              onOpenArtist={key =>
                open({ kind: 'artist', key, from: 'search' })
              }
            />
          </View>
        </View>
        <Dock
          active={tab}
          onSelect={selectTab}
          song={current}
          playing={np.playing}
          compact={width > height}
          onTogglePlay={() => nowPlaying.togglePlaying()}
          onNext={() => nowPlaying.next()}
          onOpen={openPlayer}
          onJumpForward={() => nowPlaying.jumpForward()}
          onJumpBack={() => nowPlaying.jumpBack()}
          store={nowPlaying}
        />
        <NowPlayingScreen
          visible={playerOpen}
          store={nowPlaying}
          song={current}
          notice={notice}
          library={songs}
          onCollapse={() => setPlayerOpen(false)}
          onBrowse={() => {
            setPlayerOpen(false);
            setTab('library');
          }}
        />
      </View>
    </SongMenuProvider>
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
