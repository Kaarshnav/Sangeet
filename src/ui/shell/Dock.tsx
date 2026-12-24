import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import { displayArtist, displayTitle } from '../../domain/services/songs';
import { MIN_TOUCH, useTheme } from '../theme';
import { Cover } from '../songs/Cover';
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
}: Props) {
  const theme = useTheme();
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
          <View
            accessible
            accessibilityLabel={`Now playing: ${displayTitle(
              song,
            )}, ${displayArtist(song)}`}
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
          </View>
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
          <Pressable
            testID="dock-next"
            accessibilityRole="button"
            accessibilityLabel="Next"
            onPress={onNext}
            style={styles.control}
          >
            <Text style={[styles.glyph, { color: theme.ink }]}>▶▶</Text>
          </Pressable>
          <View
            style={[styles.progress, { backgroundColor: theme.hairline }]}
          />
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
