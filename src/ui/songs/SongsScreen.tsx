import { FlashList } from '@shopify/flash-list';
import { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import { songCounts, sortSongsByTitle } from '../../domain/services/songs';
import { MIN_TOUCH, useTheme } from '../theme';
import { ScanBanner } from './ScanBanner';
import { SongRow } from './SongRow';
import { useNowPlaying } from './useNowPlaying';

interface Props {
  songs: LibrarySong[];
  nowPlaying: NowPlayingStore;
  scanning: boolean;
  progress: { done: number; total: number } | null;
  /** Device locale for title order; defaults to the runtime's. */
  locale?: string;
}

/** Library > Songs: count, Play all, Shuffle and the title-ordered list (REQ-13 to 24). */
export function SongsScreen({
  songs,
  nowPlaying,
  scanning,
  progress,
  locale,
}: Props) {
  const theme = useTheme();
  const state = useNowPlaying(nowPlaying);
  const sorted = useMemo(
    () => sortSongsByTitle(songs, locale),
    [songs, locale],
  );
  const { available, unavailable } = songCounts(sorted);

  const onPress = useCallback(
    (id: string) => nowPlaying.playFrom(sorted, id),
    [nowPlaying, sorted],
  );
  const extra = useMemo(
    () => ({ current: state.currentId, playing: state.playing }),
    [state.currentId, state.playing],
  );

  return (
    <View
      testID="library"
      style={[styles.flex, { backgroundColor: theme.page }]}
    >
      {scanning ? <ScanBanner progress={progress} /> : null}
      <View style={styles.header}>
        <View style={styles.counts}>
          <Text
            testID="song-count"
            style={[styles.count, { color: theme.ink }]}
          >{`${available} ${available === 1 ? 'song' : 'songs'}`}</Text>
          {unavailable > 0 ? (
            <Text
              testID="unavailable-count"
              style={[styles.sub, { color: theme.critical }]}
            >
              {`${unavailable} unavailable`}
            </Text>
          ) : null}
        </View>
        <Pressable
          testID="play-all"
          accessibilityRole="button"
          accessibilityLabel="Play all"
          onPress={() => nowPlaying.playAll(sorted)}
          style={[styles.button, { backgroundColor: theme.primary }]}
        >
          <Text style={[styles.buttonText, { color: theme.onPrimary }]}>
            Play all
          </Text>
        </Pressable>
        <Pressable
          testID="shuffle"
          accessibilityRole="button"
          accessibilityLabel="Shuffle"
          onPress={() => nowPlaying.shuffle(sorted)}
          style={[
            styles.button,
            styles.outline,
            { borderColor: theme.primary },
          ]}
        >
          <Text style={[styles.buttonText, { color: theme.primary }]}>
            Shuffle
          </Text>
        </Pressable>
      </View>
      <FlashList
        data={sorted}
        extraData={extra}
        keyExtractor={s => s.trackId}
        renderItem={({ item }) => (
          <SongRow
            song={item}
            current={extra.current === item.trackId}
            playing={extra.playing}
            onPress={onPress}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  counts: { flexGrow: 1 },
  count: { fontSize: 17, fontWeight: '600' },
  sub: { fontSize: 15 },
  button: {
    minHeight: MIN_TOUCH,
    minWidth: 88,
    paddingHorizontal: 16,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outline: { borderWidth: 1.5 },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
