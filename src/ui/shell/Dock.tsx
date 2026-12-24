import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import { displayArtist, displayTitle } from '../../domain/services/songs';
import { MIN_TOUCH, useTheme } from '../theme';
import { Cover } from '../songs/Cover';
import { useJumpCue, useProgress } from '../player/hooks';
import { JumpButton, type JumpDirection } from '../player/JumpButton';
import { TABS, type TabKey } from './tabs';

interface Props {
  active: TabKey;
  onSelect: (k: TabKey) => void;
  /** The loaded song, or null: the card shows only while a song is loaded (REQ-02, 03). */
  song: LibrarySong | null;
  playing: boolean;
  /** Landscape: a compact dock without the card's extra height (REQ-11). */
  compact: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
  /** Tap on the card opens Now Playing (E04-REQ-25). */
  onOpen?: () => void;
  /** Long press on Next: one 30 s jump forward (E04-REQ-37). */
  onJumpForward?: () => boolean | void;
  onJumpBack?: () => boolean | void;
  /** Where the thin progress line gets its position. */
  store?: NowPlayingStore;
}

/** Thin line under the card; its own component so only it re-renders each second. */
function CardProgress({ store }: { store?: NowPlayingStore }) {
  const theme = useTheme();
  const { positionMs, durationMs } = useProgress(store);
  const fraction =
    durationMs > 0 ? Math.min(1, Math.max(0, positionMs / durationMs)) : 0;
  return (
    <View
      testID="dock-progress"
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[styles.progress, { backgroundColor: theme.hairline }]}
    >
      <View
        testID="dock-progress-fill"
        style={[
          styles.progressFill,
          { backgroundColor: theme.primary, width: `${fraction * 100}%` },
        ]}
      />
    </View>
  );
}

/** Floating dock: now-playing card (placeholder behaviour until epic 4) above the tabs. */
export function Dock({
  active,
  onSelect,
  song,
  playing,
  compact,
  onTogglePlay,
  onNext,
  onOpen,
  onJumpForward,
  onJumpBack,
  store,
}: Props) {
  const theme = useTheme();
  const { cue, show } = useJumpCue();
  // The cue shows only when the position moved (not on a song change or at 0:00).
  const jump = (d: JumpDirection) => {
    const moved = d === 'forward' ? onJumpForward?.() : onJumpBack?.();
    if (moved === true) {
      show(d === 'forward' ? '+30s' : '-30s');
    }
  };
  return (
    <View
      testID="dock"
      style={[
        styles.dock,
        compact && styles.compact,
        { backgroundColor: theme.dock },
      ]}
    >
      {song ? (
        <View
          testID="dock-card"
          accessible={false}
          style={[styles.card, { backgroundColor: theme.dockCard }]}
        >
          <Pressable
            testID="dock-open"
            accessibilityRole="button"
            accessibilityLabel={`Now playing: ${displayTitle(
              song,
            )}, ${displayArtist(song)}`}
            accessibilityHint="Opens Now Playing"
            onPress={onOpen}
            style={styles.info}
          >
            <Cover artPath={song.artPath} size={40} />
            <View style={styles.text}>
              <Text
                numberOfLines={1}
                style={[styles.title, { color: theme.ink }]}
              >
                {displayTitle(song)}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.sub, { color: theme.inkSecondary }]}
              >
                {displayArtist(song)}
              </Text>
            </View>
            {cue ? (
              <Text
                testID="dock-cue"
                accessibilityElementsHidden
                style={[styles.cue, { color: theme.primary }]}
              >
                {cue}
              </Text>
            ) : null}
          </Pressable>
          <Pressable
            testID="dock-play"
            accessibilityRole="button"
            accessibilityLabel={playing ? 'Pause' : 'Play'}
            onPress={onTogglePlay}
            style={styles.control}
          >
            <Text style={[styles.glyph, { color: theme.primary }]}>
              {playing ? '❚❚' : '▶'}
            </Text>
          </Pressable>
          <JumpButton
            testID="dock-next"
            label="Next"
            direction="forward"
            onPress={onNext}
            onJump={jump}
            style={styles.control}
          >
            <Text style={[styles.glyph, { color: theme.ink }]}>▶▶</Text>
          </JumpButton>
          <CardProgress store={store} />
        </View>
      ) : null}
      <View accessibilityRole="tablist" style={styles.tabs}>
        {TABS.map(t => {
          const on = t.key === active;
          return (
            <Pressable
              key={t.key}
              testID={`tab-${t.key}`}
              accessibilityRole="tab"
              accessibilityLabel={t.label}
              accessibilityState={{ selected: on }}
              onPress={() => onSelect(t.key)}
              style={[styles.tab, on && { backgroundColor: theme.primary }]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.tabLabel,
                  { color: on ? theme.onPrimary : theme.ink },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 8,
    borderRadius: 28,
    gap: 8,
  },
  compact: { paddingVertical: 4, gap: 4 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingLeft: 8,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  info: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: MIN_TOUCH,
  },
  text: { flex: 1 },
  title: { fontSize: 15, fontWeight: '600' },
  sub: { fontSize: 13 },
  control: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 18 },
  progress: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2 },
  progressFill: { height: 2 },
  cue: { fontSize: 15, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: 4 },
  tab: {
    flex: 1,
    minHeight: MIN_TOUCH,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  tabLabel: { fontSize: 15, fontWeight: '600' },
});
