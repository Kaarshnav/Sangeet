import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import { formatSpeed } from '../../domain/services/playerFormat';
import { displayArtist, displayTitle } from '../../domain/services/songs';
import { Cover } from '../songs/Cover';
import { MIN_TOUCH, useTheme } from '../theme';
import { useReduceMotion } from '../useReduceMotion';
import { Backdrop } from './Backdrop';
import { useJumpCue, useModes, useProgress } from './hooks';
import { JumpButton, type JumpDirection } from './JumpButton';
import { PlaybackToast } from '../shell/PlaybackToast';
import type { PlaybackNotice } from '../../domain/services/playbackSignals';
import { SeekBar } from './SeekBar';
import { SpeedSheet } from './SpeedSheet';
import { useNowPlaying } from '../songs/useNowPlaying';
import { QueueScreen } from '../queue/QueueScreen';
import { usePlaylistActions } from '../playlists/playlistActions';
import { PlaylistOverlayHost } from '../playlists/PlaylistContext';

export const MESSAGE_FILE_MISSING =
  'File not found. It may have been deleted or renamed.';
export const EMPTY_TITLE = 'Nothing playing';
export const EMPTY_BODY = 'Pick a song from your library to start.';
const WHITE = '#FFFFFF';

/** A mostly vertical downward drag starts a collapse swipe. */
export const claimsSwipe = (dx: number, dy: number) =>
  dy > 12 && dy > Math.abs(dx) * 1.5;
/** A far or fast enough swipe down collapses (E04-REQ-28). */
export const swipeCollapses = (dy: number, vy: number) => dy > 100 || vy > 1.2;

interface Props {
  visible: boolean;
  store: NowPlayingStore;
  /** The library song that is current, or null. */
  song: LibrarySong | null;
  onCollapse: () => void;
  /** "Browse library" on the empty state. */
  onBrowse: () => void;
  /** Playback messages show at the top of the player (the app's own toast sits beneath the Modal). */
  notice?: PlaybackNotice;
  /** Shows the queue button; given a library, the queue sheet opens by itself (story 4.3). */
  onOpenQueue?: () => void;
  library?: LibrarySong[];
}

/** Full-screen Now Playing over the library (E04-REQ-26 to 28). */
export function NowPlayingScreen({ visible, library, ...rest }: Props) {
  const reduceMotion = useReduceMotion();
  const [queueOpen, setQueueOpen] = useState(false);
  const playlistActions = usePlaylistActions();
  const setPlayerVisible = playlistActions?.setPlayerVisible;
  useEffect(() => {
    setPlayerVisible?.(visible);
    return () => setPlayerVisible?.(false);
  }, [visible, setPlayerVisible]);
  useEffect(() => {
    if (!visible) {
      setQueueOpen(false);
    }
  }, [visible]);
  const openQueue =
    rest.onOpenQueue ?? (library ? () => setQueueOpen(true) : undefined);
  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={rest.onCollapse}
      supportedOrientations={[
        'portrait',
        'landscape',
        'landscape-left',
        'landscape-right',
      ]}
    >
      <Player {...rest} onOpenQueue={openQueue} reduceMotion={reduceMotion} />
      <PlaylistOverlayHost origin="player" />
      {library ? (
        <QueueScreen
          visible={queueOpen && visible}
          store={rest.store}
          library={library}
          onClose={() => setQueueOpen(false)}
        />
      ) : null}
    </Modal>
  );
}

function Glyph({ children, color }: { children: ReactNode; color: string }) {
  return <Text style={[styles.glyph, { color }]}>{children}</Text>;
}

function Player({
  store,
  song,
  onCollapse,
  onBrowse,
  onOpenQueue,
  notice,
  reduceMotion,
}: Omit<Props, 'visible'> & { reduceMotion: boolean }) {
  const theme = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const np = useNowPlaying(store);
  const modes = useModes(store);
  const progress = useProgress(store);
  const [speedOpen, setSpeedOpen] = useState(false);
  const { cue, show } = useJumpCue();
  const playlists = usePlaylistActions();

  const landscape = width > height;
  const missing = !!song && !song.available;
  const empty = !song;
  const hasArt = !!song?.artPath && !missing;
  // White text on the glass panel and scrim over art; theme colors otherwise.
  const ink = hasArt ? WHITE : theme.ink;
  const inkSecondary = hasArt ? 'rgba(255,255,255,0.85)' : theme.inkSecondary;
  const accent = hasArt ? WHITE : theme.primary;
  const panel = hasArt ? 'rgba(255,255,255,0.16)' : theme.card;
  const dim = missing || empty;

  // Swipe down collapses (E04-REQ-28); children such as the seek bar claim touches first.
  const collapse = useRef(onCollapse);
  collapse.current = onCollapse;
  const sheetOpen = useRef(false);
  sheetOpen.current = speedOpen;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        !sheetOpen.current && claimsSwipe(g.dx, g.dy),
      onPanResponderRelease: (_, g) => {
        if (swipeCollapses(g.dy, g.vy)) {
          collapse.current();
        }
      },
    }),
  ).current;

  // The cue shows only when the position moved within the song.
  const jump = (d: JumpDirection) => {
    const moved = d === 'forward' ? store.jumpForward() : store.jumpBack();
    if (moved) {
      show(d === 'forward' ? '+30s' : '-30s');
    }
  };

  // The artwork shrinks first at large text sizes (E04-REQ-54).
  const room = landscape
    ? Math.min(height - 48, width * 0.38)
    : Math.min(width - 48, height * 0.4);
  const art = Math.max(88, Math.round(room / Math.max(1, fontScale - 0.3)));
  const lines = fontScale > 1.3 ? 2 : 1;

  const topBar = (
    <View style={styles.topBar}>
      <Pressable
        testID="np-collapse"
        accessibilityRole="button"
        accessibilityLabel="Collapse Now Playing"
        onPress={onCollapse}
        style={styles.touch}
      >
        <Glyph color={ink}>⌄</Glyph>
      </Pressable>
      <Text
        accessibilityRole="header"
        style={[styles.topTitle, { color: ink }]}
      >
        Now playing
      </Text>
      {onOpenQueue ? (
        <Pressable
          testID="np-queue"
          accessibilityRole="button"
          accessibilityLabel="Queue"
          onPress={onOpenQueue}
          style={styles.touch}
        >
          <Glyph color={ink}>☰</Glyph>
        </Pressable>
      ) : (
        <View style={styles.touch} />
      )}
    </View>
  );

  const artwork = (
    <View
      testID="np-artwork"
      accessible={false}
      style={[styles.artBox, { width: art, height: art }]}
    >
      <Cover artPath={hasArt ? song.artPath : null} size={art} radius={28} />
    </View>
  );

  if (empty) {
    return (
      <View
        testID="now-playing"
        style={[styles.flex, { backgroundColor: theme.page }]}
        {...pan.panHandlers}
      >
        <SafeAreaView style={styles.flex}>
          {topBar}
          <View testID="np-empty" style={styles.center}>
            <Cover artPath={null} size={Math.min(art, 160)} radius={28} />
            <Text
              accessibilityRole="header"
              style={[styles.emptyTitle, { color: theme.ink }]}
            >
              {EMPTY_TITLE}
            </Text>
            <Text style={[styles.emptyBody, { color: theme.inkSecondary }]}>
              {EMPTY_BODY}
            </Text>
            <Pressable
              testID="np-browse"
              accessibilityRole="button"
              accessibilityLabel="Browse library"
              onPress={onBrowse}
              style={[styles.browse, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.browseText, { color: theme.onPrimary }]}>
                Browse library
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
        <PlaybackToast notice={notice} />
      </View>
    );
  }

  const info = (
    <View style={styles.info}>
      <Text
        testID="np-title"
        numberOfLines={lines}
        style={[styles.title, { color: ink }]}
      >
        {displayTitle(song)}
      </Text>
      <Text
        testID="np-artist"
        numberOfLines={lines}
        style={[styles.artist, { color: inkSecondary }]}
      >
        {displayArtist(song)}
      </Text>
    </View>
  );

  const sideButton = {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  // Over art the on-state is still a color plus a dot, so it never relies on color alone (E04-REQ-41).
  const onColor = (v: boolean) =>
    v ? (hasArt ? '#FF8A70' : theme.primary) : ink;

  const playInk = hasArt ? '#1C1B1F' : theme.onPrimary;

  const panelView = (
    <View testID="np-panel" style={[styles.panel, { backgroundColor: panel }]}>
      <SeekBar
        positionMs={progress.positionMs}
        durationMs={progress.durationMs || song.durationMs}
        onSeek={ms => store.seekTo(ms)}
        disabled={dim}
        textColor={inkSecondary}
        fillColor={accent}
        trackColor={hasArt ? 'rgba(255,255,255,0.3)' : theme.hairline}
      />
      <View
        style={[styles.row, dim && styles.dimmed]}
        pointerEvents={dim ? 'none' : 'auto'}
      >
        <Pressable
          testID="np-shuffle"
          accessibilityRole="button"
          accessibilityLabel={modes.shuffle ? 'Shuffle on' : 'Shuffle off'}
          accessibilityState={{ selected: modes.shuffle, disabled: dim }}
          onPress={() => store.toggleShuffle()}
          style={sideButton}
        >
          <Glyph color={onColor(modes.shuffle)}>⇄</Glyph>
          {modes.shuffle ? (
            <View
              testID="shuffle-dot"
              style={[styles.dot, { backgroundColor: onColor(true) }]}
            />
          ) : null}
        </Pressable>
        <JumpButton
          testID="np-previous"
          label="Previous track"
          direction="back"
          onPress={() => store.previous()}
          onJump={jump}
          disabled={dim}
          style={sideButton}
        >
          <Glyph color={ink}>⏮</Glyph>
        </JumpButton>
        <Pressable
          testID="np-play"
          accessibilityRole="button"
          accessibilityLabel={np.playing ? 'Pause' : 'Play'}
          accessibilityState={{ disabled: dim }}
          onPress={() => store.togglePlaying()}
          style={[
            styles.play,
            { backgroundColor: hasArt ? WHITE : theme.primary },
          ]}
        >
          <Text style={[styles.playGlyph, { color: playInk }]}>
            {np.playing ? '❚❚' : '▶'}
          </Text>
        </Pressable>
        <JumpButton
          testID="np-next"
          label="Next track"
          direction="forward"
          onPress={() => store.next()}
          onJump={jump}
          disabled={dim}
          style={sideButton}
        >
          <Glyph color={ink}>⏭</Glyph>
        </JumpButton>
        <Pressable
          testID="np-repeat"
          accessibilityRole="button"
          accessibilityLabel={
            modes.repeat === 'off'
              ? 'Repeat off'
              : modes.repeat === 'all'
              ? 'Repeat all'
              : 'Repeat one'
          }
          accessibilityState={{
            selected: modes.repeat !== 'off',
            disabled: dim,
          }}
          onPress={() => store.cycleRepeat()}
          style={sideButton}
        >
          <Glyph color={onColor(modes.repeat !== 'off')}>
            {modes.repeat === 'one' ? '①' : '⟲'}
          </Glyph>
          {modes.repeat !== 'off' ? (
            <View
              testID="repeat-dot"
              style={[styles.dot, { backgroundColor: onColor(true) }]}
            />
          ) : null}
        </Pressable>
      </View>
      <View style={styles.chipRow}>
        <Pressable
          testID="np-speed"
          accessibilityRole="button"
          accessibilityLabel={`Playback speed ${formatSpeed(modes.rate)} times`}
          onPress={() => setSpeedOpen(true)}
          style={[styles.chip, { borderColor: inkSecondary }]}
        >
          <Text style={[styles.chipText, { color: ink }]}>
            {`${formatSpeed(modes.rate)}×`}
          </Text>
        </Pressable>
        {playlists && !missing ? (
          <Pressable
            testID="np-playlist"
            accessibilityRole="button"
            accessibilityLabel="Add to playlist"
            onPress={() => playlists.addToPlaylist([song], 'player')}
            style={[styles.chip, { borderColor: inkSecondary }]}
          >
            <Text style={[styles.chipText, { color: ink }]}>+ Playlist</Text>
          </Pressable>
        ) : null}
        {cue ? (
          <Text
            testID="np-cue"
            accessibilityElementsHidden
            style={[styles.cue, { color: ink }]}
          >
            {cue}
          </Text>
        ) : null}
      </View>
    </View>
  );

  return (
    <View
      testID="now-playing"
      style={[styles.flex, { backgroundColor: theme.page }]}
      {...pan.panHandlers}
    >
      <Backdrop
        artPath={hasArt ? song.artPath : null}
        reduceMotion={reduceMotion}
      />
      <SafeAreaView style={styles.flex}>
        {landscape ? (
          <View testID="np-landscape" style={styles.landscape}>
            <View style={styles.left}>{artwork}</View>
            <ScrollView
              testID="np-right"
              style={styles.right}
              contentContainerStyle={styles.rightContent}
            >
              <View style={styles.landscapeBar}>
                <Pressable
                  testID="np-collapse"
                  accessibilityRole="button"
                  accessibilityLabel="Collapse Now Playing"
                  onPress={onCollapse}
                  style={styles.touch}
                >
                  <Glyph color={ink}>⌄</Glyph>
                </Pressable>
                {onOpenQueue ? (
                  <Pressable
                    testID="np-queue"
                    accessibilityRole="button"
                    accessibilityLabel="Queue"
                    onPress={onOpenQueue}
                    style={styles.touch}
                  >
                    <Glyph color={ink}>☰</Glyph>
                  </Pressable>
                ) : null}
              </View>
              {info}
              {missing ? <Missing color={ink} /> : null}
              {panelView}
            </ScrollView>
          </View>
        ) : (
          <View testID="np-portrait" style={styles.flex}>
            {topBar}
            <View style={styles.artSlot}>{artwork}</View>
            {info}
            {missing ? <Missing color={ink} /> : null}
            {panelView}
          </View>
        )}
      </SafeAreaView>
      <PlaybackToast notice={notice} />
      {speedOpen ? (
        <SpeedSheet
          rate={modes.rate}
          onPick={r => {
            store.setRate(r);
            setSpeedOpen(false);
          }}
          onClose={() => setSpeedOpen(false)}
        />
      ) : null}
    </View>
  );
}

function Missing({ color }: { color: string }) {
  return (
    <Text
      testID="np-missing"
      accessibilityRole="alert"
      style={[styles.missing, { color }]}
    >
      {MESSAGE_FILE_MISSING}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  topTitle: { fontSize: 17, fontWeight: '600' },
  touch: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 24 },
  artBox: { alignSelf: 'center' },
  artSlot: { flex: 1, justifyContent: 'center', paddingVertical: 8 },
  info: { paddingHorizontal: 24, paddingVertical: 8, gap: 2 },
  title: { fontSize: 24, fontWeight: '700' },
  artist: { fontSize: 17 },
  missing: { paddingHorizontal: 24, fontSize: 15 },
  panel: { margin: 16, padding: 16, borderRadius: 28, gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dimmed: { opacity: 0.4 },
  play: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playGlyph: { fontSize: 24 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chip: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    paddingHorizontal: 16,
    borderRadius: 9999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: 15, fontWeight: '600' },
  cue: { fontSize: 17, fontWeight: '700' },
  landscape: { flex: 1, flexDirection: 'row', padding: 16, gap: 16 },
  left: { flex: 0.38, justifyContent: 'center' },
  right: { flex: 0.62 },
  rightContent: { flexGrow: 1, justifyContent: 'center' },
  landscapeBar: { flexDirection: 'row', justifyContent: 'space-between' },
  emptyTitle: { fontSize: 24, fontWeight: '700' },
  emptyBody: { fontSize: 17, textAlign: 'center' },
  browse: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 28,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  browseText: { fontSize: 17, fontWeight: '600' },
});
