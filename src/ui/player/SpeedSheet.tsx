import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SPEED_CHOICES, formatSpeed } from '../../domain/services/playerFormat';
import { MIN_TOUCH, useTheme } from '../theme';

interface Props {
  rate: number;
  onPick: (rate: number) => void;
  onClose: () => void;
}

/** Bottom sheet with the six speeds (E04-REQ-45). */
export function SpeedSheet({ rate, onPick, onClose }: Props) {
  const theme = useTheme();
  return (
    <View testID="speed-sheet" style={StyleSheet.absoluteFill}>
      <Pressable
        testID="speed-scrim"
        accessibilityRole="button"
        accessibilityLabel="Close playback speed"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, styles.scrim]}
      />
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        style={[styles.sheet, { backgroundColor: theme.card }]}
      >
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: theme.ink }]}
        >
          Playback speed
        </Text>
        {SPEED_CHOICES.map(r => {
          const on = r === rate;
          return (
            <Pressable
              key={r}
              testID={`speed-${formatSpeed(r)}`}
              accessibilityRole="button"
              accessibilityLabel={`${formatSpeed(r)} times`}
              accessibilityState={{ selected: on }}
              onPress={() => onPick(r)}
              style={styles.option}
            >
              <Text
                style={[
                  styles.optionText,
                  { color: on ? theme.primary : theme.ink },
                ]}
              >
                {`${formatSpeed(r)}×${on ? '  ✓' : ''}`}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          testID="speed-close"
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={styles.option}
        >
          <Text style={[styles.optionText, { color: theme.inkSecondary }]}>
            Close
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 32,
  },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  option: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  optionText: { fontSize: 17 },
});
