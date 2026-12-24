import { useRef, useState } from 'react';
import {
  type GestureResponderEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  formatClock,
  formatRemaining,
  spokenPosition,
} from '../../domain/services/playerFormat';

/** VoiceOver increment and decrement move this far. */
export const SEEK_STEP_MS = 10000;

interface Props {
  positionMs: number;
  durationMs: number;
  onSeek: (positionMs: number) => void;
  disabled?: boolean;
  /** Text and fill colors; the player passes white over art. */
  textColor: string;
  fillColor: string;
  trackColor: string;
}

/**
 * Tap or drag to a position; elapsed time at left, remaining at right
 * (E04-REQ-29, 30). Built on the responder system, no gesture library.
 */
export function SeekBar({
  positionMs,
  durationMs,
  onSeek,
  disabled,
  textColor,
  fillColor,
  trackColor,
}: Props) {
  const width = useRef(0);
  const [drag, setDrag] = useState<number | null>(null);
  const usable = !disabled && durationMs > 0;
  const shown = drag ?? positionMs;
  const fraction = durationMs > 0 ? Math.min(1, shown / durationMs) : 0;
  const at = (e: GestureResponderEvent) => {
    const x = Math.min(width.current, Math.max(0, e.nativeEvent.locationX));
    return width.current > 0 ? Math.round((x / width.current) * durationMs) : 0;
  };
  const step = (delta: number) =>
    onSeek(Math.min(durationMs, Math.max(0, positionMs + delta)));

  return (
    <View>
      <View
        testID="seek-bar"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Seek"
        accessibilityValue={{ text: spokenPosition(positionMs, durationMs) }}
        accessibilityState={{ disabled: !usable }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={e => {
          if (!usable) {
            return;
          }
          step(
            e.nativeEvent.actionName === 'increment'
              ? SEEK_STEP_MS
              : -SEEK_STEP_MS,
          );
        }}
        onLayout={e => {
          width.current = e.nativeEvent.layout.width;
        }}
        onStartShouldSetResponder={() => usable}
        onResponderTerminationRequest={() => false}
        onResponderGrant={e => setDrag(at(e))}
        onResponderMove={e => setDrag(at(e))}
        onResponderRelease={e => {
          onSeek(at(e));
          setDrag(null);
        }}
        onResponderTerminate={() => setDrag(null)}
        style={styles.touch}
      >
        <View
          pointerEvents="none"
          style={[styles.track, { backgroundColor: trackColor }]}
        >
          <View
            testID="seek-fill"
            style={[
              styles.fill,
              { backgroundColor: fillColor, width: `${fraction * 100}%` },
            ]}
          />
        </View>
      </View>
      <View style={styles.times} accessibilityElementsHidden>
        <Text testID="seek-elapsed" style={[styles.time, { color: textColor }]}>
          {formatClock(shown)}
        </Text>
        <Text
          testID="seek-remaining"
          style={[styles.time, { color: textColor }]}
        >
          {formatRemaining(shown, durationMs)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  touch: { minHeight: 44, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { fontSize: 13, fontVariant: ['tabular-nums'] },
});
