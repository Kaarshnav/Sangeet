import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MIN_TOUCH, useTheme } from '../theme';

/** Play and Shuffle for an album or artist page (REQ-32, 38). */
export function PlayButtons({
  onPlay,
  onShuffle,
  canPlay,
  canShuffle,
  onAddAll,
}: {
  onPlay: () => void;
  onShuffle: () => void;
  canPlay: boolean;
  canShuffle: boolean;
  /** Album and artist pages: opens Add to playlist for every available song (E05-REQ-13). */
  onAddAll?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.column}>
      <View style={styles.row}>
        <Pressable
          testID="page-play"
          accessibilityRole="button"
          accessibilityLabel="Play"
          accessibilityState={{ disabled: !canPlay }}
          disabled={!canPlay}
          onPress={onPlay}
          style={[
            styles.button,
            { backgroundColor: theme.primary },
            !canPlay && styles.dim,
          ]}
        >
          <Text style={[styles.text, { color: theme.onPrimary }]}>Play</Text>
        </Pressable>
        <Pressable
          testID="page-shuffle"
          accessibilityRole="button"
          accessibilityLabel="Shuffle"
          accessibilityState={{ disabled: !canShuffle }}
          disabled={!canShuffle}
          onPress={onShuffle}
          style={[
            styles.button,
            styles.outline,
            { borderColor: theme.primary },
            !canShuffle && styles.dim,
          ]}
        >
          <Text style={[styles.text, { color: theme.primary }]}>Shuffle</Text>
        </Pressable>
      </View>
      {onAddAll && canPlay ? (
        <Pressable
          testID="page-add-all"
          accessibilityRole="button"
          accessibilityLabel="Add all to playlist"
          onPress={onAddAll}
          style={styles.addAll}
        >
          <Text style={[styles.text, { color: theme.primary }]}>
            Add all to playlist
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.45 },
  column: { alignItems: 'center' },
  addAll: {
    minHeight: MIN_TOUCH,
    marginTop: 4,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', gap: 12, marginTop: 16 },
  button: {
    minHeight: MIN_TOUCH,
    minWidth: 120,
    paddingHorizontal: 20,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outline: { borderWidth: 1.5 },
  text: { fontSize: 16, fontWeight: '600' },
});
