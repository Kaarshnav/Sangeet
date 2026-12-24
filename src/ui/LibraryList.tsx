import { FlatList, StyleSheet, Text, View } from 'react-native';
import type { LibrarySong } from '../domain/ports/LibraryStore';
import { useTheme } from './theme';

interface Props {
  songs: LibrarySong[];
  /** Shown only when a scan has run longer than a second (REQ-10). */
  progress: { done: number; total: number } | null;
}

/** Plain song list; the browse screens arrive in the next epic. */
export function LibraryList({ songs, progress }: Props) {
  const theme = useTheme();
  return (
    <View
      testID="library"
      style={[styles.flex, { backgroundColor: theme.page }]}
    >
      {progress ? (
        <Text
          testID="scan-progress"
          accessibilityLiveRegion="polite"
          style={[styles.progress, { color: theme.inkSecondary }]}
        >
          {`Scanning ${progress.done} of ${progress.total}`}
        </Text>
      ) : null}
      <FlatList
        data={songs}
        keyExtractor={s => s.trackId}
        renderItem={({ item }) => (
          <View
            accessible
            accessibilityLabel={`${item.title}, ${item.artist}`}
            style={[styles.row, { borderBottomColor: theme.hairline }]}
          >
            <Text
              numberOfLines={1}
              style={[styles.title, { color: theme.ink }]}
            >
              {item.title}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.sub, { color: theme.inkSecondary }]}
            >
              {item.artist}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  progress: { fontSize: 15, padding: 12 },
  row: {
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 17 },
  sub: { fontSize: 15 },
});
