import { useEffect, useState } from 'react';
import {
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import { HOME_LINE, coverTint, greetingFor } from '../../domain/services/home';
import {
  displayArtist,
  displayTitle,
  formatDuration,
  spokenDuration,
} from '../../domain/services/songs';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import { useProgress } from '../player/hooks';
import { Cover } from '../songs/Cover';
import { MIN_TOUCH, useTheme } from '../theme';
import type { SegmentKey } from '../shell/tabs';

/** Title, artist, and where the song is when it has started; nothing blank. */
export function continueLabel(song: LibrarySong, positionMs: number) {
  const parts = [displayTitle(song), displayArtist(song)];
  if (positionMs > 0) {
    const total = spokenDuration(song.durationMs);
    const at = spokenDuration(positionMs);
    parts.push(total ? `${at} of ${total}` : at);
  }
  return `Continue listening: ${parts.join(', ')}`;
}

const position = (ms: number) => (ms > 0 ? formatDuration(ms) : '0:00');

export type HomeChip = SegmentKey | 'favourites';

const CHIPS: { key: HomeChip; label: string }[] = [
  { key: 'songs', label: 'Songs' },
  { key: 'albums', label: 'Albums' },
  { key: 'artists', label: 'Artists' },
  { key: 'folders', label: 'Folders' },
  { key: 'favourites', label: 'Favourites' },
];

interface Props {
  /** The loaded song, or null. */
  current: LibrarySong | null;
  /** Playback position; overrides the one read from `progressFrom`. */
  positionMs?: number;
  /** Where the Continue card reads the live position from. */
  progressFrom?: NowPlayingStore;
  /** Recently played, newest first; epic 5 supplies it. Empty hides the carousel. */
  recent?: LibrarySong[];
  onOpenChip: (chip: HomeChip) => void;
  /** Favourites screen exists (epic 5); without it the chip is announced as disabled. */
  favouritesEnabled?: boolean;
  /** Opens Now Playing (epic 4); absent means the card does nothing. */
  onOpenNowPlaying?: () => void;
  onPlayRecent?: (songs: LibrarySong[], trackId: string) => void;
  /** Injectable clock for the greeting. */
  now?: () => Date;
  /** True while the Home tab is selected; the greeting refreshes then. */
  active?: boolean;
}

/** Greeting that refreshes when the app returns to the foreground and when Home is selected. */
export function useGreeting(now: () => Date, active: boolean) {
  const [greeting, setGreeting] = useState(() => greetingFor(now()));
  useEffect(() => {
    if (active) {
      setGreeting(greetingFor(now()));
    }
  }, [active, now]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') {
        setGreeting(greetingFor(now()));
      }
    });
    return () => sub?.remove();
  }, [now]);
  return greeting;
}

const defaultNow = () => new Date();

export function HomeTab({
  current,
  positionMs: positionProp,
  progressFrom,
  recent = [],
  onOpenChip,
  favouritesEnabled = false,
  onOpenNowPlaying,
  onPlayRecent,
  now = defaultNow,
  active = true,
}: Props) {
  const theme = useTheme();
  // Only the visible Home tab follows the clock; hidden, it does not re-render each second.
  const live = useProgress(active ? progressFrom : undefined);
  const positionMs = positionProp ?? live.positionMs;
  const greeting = useGreeting(now, active);
  const { fontScale } = useWindowDimensions();
  const lines = fontScale > 1.3 ? 2 : 1;
  const shown = recent;
  const tint = coverTint(current?.artPath ?? null);

  return (
    <View testID="home" style={styles.flex}>
      {tint ? (
        <View
          testID="home-tint"
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: tint }]}
        />
      ) : null}
      <ScrollView contentContainerStyle={styles.content}>
        <Text
          accessibilityRole="header"
          style={[styles.greeting, { color: theme.ink }]}
        >
          {greeting}
        </Text>
        <Text style={[styles.line, { color: theme.inkSecondary }]}>
          {HOME_LINE}
        </Text>

        <Text
          accessibilityRole="header"
          style={[styles.section, { color: theme.ink }]}
        >
          Continue listening
        </Text>
        {current ? (
          <Pressable
            testID="continue-card"
            accessibilityRole="button"
            accessibilityLabel={continueLabel(current, positionMs)}
            accessibilityState={{ disabled: !onOpenNowPlaying }}
            onPress={onOpenNowPlaying}
            style={[styles.card, { backgroundColor: theme.card }]}
          >
            <Cover artPath={current.artPath} size={72} radius={12} />
            <View style={styles.cardText} accessible={false}>
              <Text
                numberOfLines={2}
                style={[styles.title, { color: theme.ink }]}
              >
                {displayTitle(current)}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.sub, { color: theme.inkSecondary }]}
              >
                {displayArtist(current)}
              </Text>
              <Text
                testID="continue-position"
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={[styles.sub, { color: theme.inkSecondary }]}
              >
                {`${position(positionMs)} / ${formatDuration(
                  current.durationMs,
                )}`}
              </Text>
            </View>
          </Pressable>
        ) : (
          <View
            testID="nothing-playing"
            accessible
            accessibilityLabel="Nothing playing yet. Pick a song to get started."
            style={[
              styles.card,
              styles.emptyCard,
              { backgroundColor: theme.card },
            ]}
          >
            <Text style={[styles.title, { color: theme.ink }]}>
              Nothing playing yet
            </Text>
            <Text style={[styles.sub, { color: theme.inkSecondary }]}>
              Pick a song to get started.
            </Text>
          </View>
        )}

        {shown.length > 0 ? (
          <View testID="recent-carousel">
            <Text
              accessibilityRole="header"
              style={[styles.section, { color: theme.ink }]}
            >
              Recently played
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.carousel}
            >
              {shown.map(s => (
                <Pressable
                  key={s.trackId}
                  testID="recent-item"
                  accessibilityRole="button"
                  accessibilityLabel={`${displayTitle(s)}, ${displayArtist(s)}`}
                  onPress={() => onPlayRecent?.(shown, s.trackId)}
                  style={styles.recent}
                >
                  <Cover artPath={s.artPath} size={120} radius={12} />
                  <Text
                    numberOfLines={lines}
                    style={[styles.recentTitle, { color: theme.ink }]}
                  >
                    {displayTitle(s)}
                  </Text>
                  <Text
                    numberOfLines={lines}
                    style={[styles.sub, { color: theme.inkSecondary }]}
                  >
                    {displayArtist(s)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <Text
          accessibilityRole="header"
          style={[styles.section, { color: theme.ink }]}
        >
          Your library
        </Text>
        <View style={styles.chips}>
          {CHIPS.map(c => (
            <Pressable
              key={c.key}
              testID={`chip-${c.key}`}
              accessibilityRole="button"
              accessibilityLabel={c.label}
              accessibilityState={{
                disabled: c.key === 'favourites' && !favouritesEnabled,
              }}
              onPress={() => onOpenChip(c.key)}
              style={[
                styles.chip,
                { backgroundColor: theme.card, borderColor: theme.hairline },
              ]}
            >
              <Text style={[styles.chipText, { color: theme.primary }]}>
                {c.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 32 },
  greeting: { fontSize: 30, fontWeight: '700' },
  line: { fontSize: 17, marginTop: 4 },
  section: { fontSize: 20, fontWeight: '600', marginTop: 28, marginBottom: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 14,
    gap: 14,
  },
  emptyCard: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  cardText: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '600' },
  sub: { fontSize: 15 },
  carousel: { gap: 14 },
  recent: { width: 120, gap: 2 },
  recentTitle: { fontSize: 15, fontWeight: '600', marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 18,
    justifyContent: 'center',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: { fontSize: 17, fontWeight: '600' },
});
