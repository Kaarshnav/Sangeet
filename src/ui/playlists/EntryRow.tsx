import { memo, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { PlaylistEntry } from '../../domain/ports/PlaylistStore';
import {
  displayArtist,
  displayTitle,
  formatDuration,
  spokenDuration,
} from '../../domain/services/songs';
import { Cover } from '../songs/Cover';
import { PulseBars } from '../songs/PulseBars';
import { MIN_TOUCH, useTheme } from '../theme';

export const ENTRY_HEIGHT = 64;

export type EntryAction = 'up' | 'down' | 'remove';

interface Props {
  entry: PlaylistEntry;
  index: number;
  count: number;
  current: boolean;
  playing: boolean;
  editing: boolean;
  lines: number;
  onPlay: (entry: PlaylistEntry) => void;
  onMenu: (entry: PlaylistEntry) => void;
  onMissing: (entry: PlaylistEntry) => void;
  onAction: (entry: PlaylistEntry, action: EntryAction) => void;
  onMeasure: (trackId: string, height: number) => void;
  onDragStart: () => void;
  onDragEnd: (entry: PlaylistEntry, dy: number) => void;
}

/** "Title, unavailable" for a missing file (E05-REQ-37). */
export function entryLabel(entry: PlaylistEntry, current: boolean) {
  const title = displayTitle(entry);
  if (!entry.available) {
    return `${title}, unavailable`;
  }
  const parts = [title, displayArtist(entry)];
  const spoken = spokenDuration(entry.durationMs);
  if (spoken) {
    parts.push(spoken);
  }
  if (current) {
    parts.push('now playing');
  }
  return parts.join(', ');
}

/**
 * One playlist row (E05-REQ-15, 25, 29, 37). Edit mode swaps the menu for a
 * red minus and a drag handle; Move up and Move down are VoiceOver actions.
 */
export const EntryRow = memo(function EntryRowView(p: Props) {
  const { entry } = p;
  const theme = useTheme();
  const dy = useRef(new Animated.Value(0)).current;
  const [dragging, setDragging] = useState(false);
  const live = useRef(p);
  live.current = p;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          setDragging(true);
          live.current.onDragStart();
        },
        onPanResponderMove: (_, g) => dy.setValue(g.dy),
        onPanResponderRelease: (_, g) => {
          dy.setValue(0);
          setDragging(false);
          live.current.onDragEnd(live.current.entry, g.dy);
        },
        onPanResponderTerminate: () => {
          dy.setValue(0);
          setDragging(false);
          live.current.onDragEnd(live.current.entry, 0);
        },
      }),
    [dy],
  );
  const grey = entry.available ? 1 : 0.45;
  const title = displayTitle(entry);
  const label = entryLabel(entry, p.current);
  const actions = p.editing
    ? [
        ...(p.index > 0 ? [{ name: 'up', label: 'Move up' }] : []),
        ...(p.index < p.count - 1
          ? [{ name: 'down', label: 'Move down' }]
          : []),
      ]
    : [];
  return (
    <Animated.View
      onLayout={e => p.onMeasure(entry.trackId, e.nativeEvent.layout.height)}
      style={[
        styles.wrap,
        { minHeight: ENTRY_HEIGHT, borderBottomColor: theme.hairline },
        dragging && styles.lifted,
        { transform: [{ translateY: dy }] },
      ]}
    >
      {p.editing ? (
        <Pressable
          testID="entry-remove"
          accessibilityRole="button"
          accessibilityLabel={`Remove ${title} from playlist`}
          onPress={() => p.onAction(entry, 'remove')}
          style={styles.touch}
        >
          <View style={[styles.minus, { backgroundColor: theme.critical }]}>
            <Text style={styles.minusGlyph}>{'\u2212'}</Text>
          </View>
        </Pressable>
      ) : null}
      <Pressable
        testID="entry-row"
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{
          selected: p.current,
          disabled: !entry.available && !p.editing,
        }}
        accessibilityActions={actions}
        onAccessibilityAction={e =>
          p.onAction(entry, e.nativeEvent.actionName as EntryAction)
        }
        // Tapping a row does nothing while Edit is on (E05-REQ-25).
        onPress={() =>
          p.editing
            ? undefined
            : entry.available
            ? p.onPlay(entry)
            : p.onMissing(entry)
        }
        style={styles.main}
      >
        {entry.available ? (
          <Cover artPath={entry.artPath} />
        ) : (
          <View
            testID="unavailable-tile"
            accessible={false}
            style={[styles.greyTile, { backgroundColor: theme.hairline }]}
          />
        )}
        <View style={styles.text}>
          <Text
            numberOfLines={p.lines}
            style={[
              styles.title,
              {
                color: p.current ? theme.primary : theme.ink,
                opacity: grey,
              },
            ]}
          >
            {title}
          </Text>
          {entry.available ? (
            <Text
              numberOfLines={p.lines}
              style={[styles.sub, { color: theme.inkSecondary }]}
            >
              {displayArtist(entry)}
            </Text>
          ) : (
            <Text
              testID="unavailable-label"
              style={[styles.sub, { color: theme.critical }]}
            >
              Unavailable
            </Text>
          )}
        </View>
        {p.current && !p.editing ? (
          <PulseBars playing={p.playing} color={theme.primary} />
        ) : null}
        {entry.available ? (
          <Text style={[styles.duration, { color: theme.inkSecondary }]}>
            {formatDuration(entry.durationMs)}
          </Text>
        ) : null}
      </Pressable>
      {p.editing ? (
        <View
          testID="entry-handle"
          accessible={false}
          importantForAccessibility="no"
          accessibilityElementsHidden
          style={styles.touch}
          {...pan.panHandlers}
        >
          <Text style={[styles.glyph, { color: theme.inkSecondary }]}>
            {'\u2261'}
          </Text>
        </View>
      ) : entry.available ? (
        <Pressable
          testID="entry-menu"
          accessibilityRole="button"
          accessibilityLabel={`More for ${title}`}
          onPress={() => p.onMenu(entry)}
          style={styles.touch}
        >
          <Text style={[styles.glyph, { color: theme.ink }]}>{'\u22EF'}</Text>
        </Pressable>
      ) : (
        <View style={styles.touch} />
      )}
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
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  lifted: { zIndex: 10, elevation: 4 },
  greyTile: { width: 48, height: 48, borderRadius: 8 },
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
  minus: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minusGlyph: { color: '#FFFFFF', fontSize: 18, lineHeight: 20 },
});
