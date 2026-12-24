import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

/** Three bars that pulse while playing and rest when paused (REQ-19). Decorative for VoiceOver. */
export function PulseBars({
  playing,
  color,
}: {
  playing: boolean;
  color: string;
}) {
  const values = useRef([0, 1, 2].map(() => new Animated.Value(0.4))).current;

  useEffect(() => {
    if (!playing) {
      values.forEach(v => v.setValue(0.4));
      return;
    }
    const loops = values.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, {
            toValue: 1,
            duration: 380 + i * 90,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(v, {
            toValue: 0.3,
            duration: 380 + i * 90,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, [playing, values]);

  return (
    <View
      testID={playing ? 'pulse-bars-active' : 'pulse-bars-paused'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.row}
    >
      {values.map((v, i) => (
        <Animated.View
          key={i}
          style={[
            styles.bar,
            { backgroundColor: color, transform: [{ scaleY: v }] },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 18,
    gap: 2,
    marginRight: 8,
  },
  bar: { width: 3, height: 18, borderRadius: 1.5 },
});
