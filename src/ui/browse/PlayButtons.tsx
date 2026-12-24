import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MIN_TOUCH, useTheme } from '../theme';

/** Play and Shuffle for an album or artist page (REQ-32, 38). */
export function PlayButtons({
  onPlay,
  onShuffle,
  canPlay,
  canShuffle,
}: {
  onPlay: () => void;
  onShuffle: () => void;
  canPlay: boolean;
  canShuffle: boolean;
}) {
  const theme = useTheme();
  return (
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
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.45 },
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
