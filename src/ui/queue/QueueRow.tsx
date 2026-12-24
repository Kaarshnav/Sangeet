import { memo, useMemo, useRef } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { QueueRow as Row } from '../../domain/services/queueView';
import {
  displayArtist,
  displayTitle,
  formatDuration,
} from '../../domain/services/songs';
import { Cover } from '../songs/Cover';
import { MIN_TOUCH } from '../theme';

export const ROW_HEIGHT = 64;

export type RowAction = 'up' | 'down' | 'top' | 'next' | 'remove';

interface Props {
  row: Row;
  minHeight: number;
  onMeasure: (key: string, height: number) => void;
  lines: number;
  ink: string;
  inkSecondary: string;
  line: string;
  onJump: (row: Row) => void;
  onMenu: (row: Row) => void;
  onAction: (row: Row, action: RowAction) => void;
  onDragStart: () => void;
  onDragEnd: (row: Row, dy: number) => void;
}

/** "Title, artist, position N of M" (E04-REQ-69). */
export const rowLabel = (row: Row) =>
  `${displayTitle(row.song)}, ${displayArtist(row.song)}, position ${
    row.rank
  } of ${row.total}`;

/**
 * One upcoming song: tap to jump, a menu, a drag handle and, for VoiceOver,
 * Move up, Move down and Move to top as actions (E04-REQ-57..59, 69).
 */
export const QueueRow = memo(function QueueRowView(p: Props) {
  const { row } = p;
  const dy = useRef(new Animated.Value(0)).current;
  const live = useRef(p);
  live.current = p;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => live.current.onDragStart(),
        onPanResponderMove: (_, g) => dy.setValue(g.dy),
        onPanResponderRelease: (_, g) => {
          dy.setValue(0);
          live.current.onDragEnd(live.current.row, g.dy);
        },
        onPanResponderTerminate: () => {
          dy.setValue(0);
          live.current.onDragEnd(live.current.row, 0);
        },
      }),
    [dy],
  );
  const actions = [
    { name: 'up', label: 'Move up' },
    { name: 'down', label: 'Move down' },
    { name: 'top', label: 'Move to top' },
    ...(row.group === 'from' ? [{ name: 'next', label: 'Play next' }] : []),
    { name: 'remove', label: 'Remove from queue' },
  ];
  return (
    <Animated.View
      onLayout={e => p.onMeasure(row.key, e.nativeEvent.layout.height)}
      style={[
        styles.wrap,
        { minHeight: p.minHeight, borderBottomColor: p.line },
        { transform: [{ translateY: dy }] },
      ]}
    >
      <Pressable
        testID="queue-row"
        accessible
        accessibilityRole="button"
        accessibilityLabel={rowLabel(row)}
        accessibilityActions={actions}
        onAccessibilityAction={e =>
          p.onAction(row, e.nativeEvent.actionName as RowAction)
        }
        onPress={() => p.onJump(row)}
        style={styles.main}
      >
        <Cover artPath={row.song.artPath} />
        <View style={styles.text}>
          <Text
            numberOfLines={p.lines}
            style={[styles.title, { color: p.ink }]}
          >
            {displayTitle(row.song)}
          </Text>
          <Text
            numberOfLines={p.lines}
            style={[styles.sub, { color: p.inkSecondary }]}
          >
            {displayArtist(row.song)}
          </Text>
        </View>
        <Text style={[styles.duration, { color: p.inkSecondary }]}>
          {formatDuration(row.song.durationMs)}
        </Text>
      </Pressable>
      <Pressable
        testID="queue-row-menu"
        accessible={false}
        importantForAccessibility="no"
        accessibilityElementsHidden
        onPress={() => p.onMenu(row)}
        style={styles.touch}
      >
        <Text style={[styles.glyph, { color: p.ink }]}>⋯</Text>
      </Pressable>
      <View
        testID="queue-handle"
        accessible={false}
        importantForAccessibility="no"
        accessibilityElementsHidden
        style={styles.touch}
        {...pan.panHandlers}
      >
        <Text style={[styles.glyph, { color: p.inkSecondary }]}>≡</Text>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  title: { fontSize: 17, fontWeight: '600' },
  sub: { fontSize: 15 },
  duration: { fontSize: 15, fontVariant: ['tabular-nums'] },
  touch: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 22 },
});
