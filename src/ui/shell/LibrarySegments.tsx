import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { SEGMENTS, type SegmentKey } from './tabs';

/** Songs, Albums, Artists, Folders (REQ-06). */
export function LibrarySegments({
  active,
  onSelect,
}: {
  active: SegmentKey;
  onSelect: (k: SegmentKey) => void;
}) {
  const theme = useTheme();
  return (
    <View
      testID="segments"
      accessibilityRole="tablist"
      style={[styles.wrap, { backgroundColor: theme.card }]}
    >
      {SEGMENTS.map(s => {
        const on = s.key === active;
        return (
          <Pressable
            key={s.key}
            testID={`segment-${s.key}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={s.label}
            onPress={() => onSelect(s.key)}
            style={[styles.seg, on && { backgroundColor: theme.primary }]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                styles.label,
                { color: on ? theme.onPrimary : theme.ink },
              ]}
            >
              {s.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginVertical: 4,
    padding: 3,
    borderRadius: 9999,
  },
  seg: {
    flex: 1,
    minHeight: 44,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  label: { fontSize: 15, fontWeight: '600' },
});
