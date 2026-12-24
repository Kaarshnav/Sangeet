import { FlashList } from '@shopify/flash-list';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  AccessibilityInfo,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import {
  buildQueue,
  dragTarget,
  moveTarget,
  type DragItem,
  type QueueRow as Row,
} from '../../domain/services/queueView';
import { displayArtist, displayTitle } from '../../domain/services/songs';
import { Backdrop } from '../player/Backdrop';
import { useModes } from '../player/hooks';
import { Cover } from '../songs/Cover';
import { PulseBars } from '../songs/PulseBars';
import { useNowPlaying } from '../songs/useNowPlaying';
import { MIN_TOUCH, useTheme } from '../theme';
import { useReduceMotion } from '../useReduceMotion';
import { QueueRow, ROW_HEIGHT, type RowAction } from './QueueRow';

export const QUEUE_LAST_TITLE = 'That\u2019s the last song';
export const QUEUE_LAST_BODY =
  'Nothing is queued after it. Add songs from your library with \u201CAdd to queue\u201D.';
export const QUEUE_EMPTY_TITLE = 'Nothing up next';
export const QUEUE_EMPTY_BODY =
  'Add songs from your library with \u201CPlay next\u201D or \u201CAdd to queue\u201D.';
export const QUEUE_NOTE =
  'Reordering the queue doesn\u2019t change your playlist.';
export const CLEAR_TITLE = 'Clear the queue?';
export const CLEAR_BODY =
  'The current song keeps playing. Upcoming songs are removed from the queue only, not from your library or playlists.';
export const ORDER_SAVED = 'Order saved';
const HEADER_HEIGHT = 44;
const CURRENT_HEIGHT = 72;
const SAVED_MS = 1500;
const WHITE = '#FFFFFF';

type Item =
  | { type: 'header'; key: string; title: string; hint: string }
  | { type: 'current'; key: string; song: LibrarySong }
  | { type: 'row'; key: string; row: Row }
  | { type: 'note'; key: string; text: string }
  | { type: 'empty'; key: string; title: string; body: string };

interface Props {
  visible: boolean;
  store: NowPlayingStore;
  /** Library songs, for fresh availability; the store's own copies fill the gaps. */
  library: LibrarySong[];
  onClose: () => void;
}

/** The queue sheet over the cover backdrop (E04-REQ-55..69). */
export function QueueScreen({ visible, ...rest }: Props) {
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={rest.onClose}
      supportedOrientations={[
        'portrait',
        'landscape',
        'landscape-left',
        'landscape-right',
      ]}
    >
      <Queue {...rest} reduceMotion={reduceMotion} />
    </Modal>
  );
}

function Queue({
  store,
  library,
  onClose,
  reduceMotion,
}: Omit<Props, 'visible'> & { reduceMotion: boolean }) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const np = useNowPlaying(store);
  const modes = useModes(store);
  const view = useSyncExternalStore(
    store.subscribeQueueView,
    store.getQueueView,
  );
  const byId = useMemo(
    () => new Map(library.map(s => [s.trackId, s])),
    [library],
  );
  const sections = useMemo(
    () => buildQueue(view, id => byId.get(id) ?? store.songFor(id)),
    [view, byId, store],
  );
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );
  const flashSaved = useCallback(() => {
    setSaved(true);
    AccessibilityInfo.announceForAccessibility?.(ORDER_SAVED);
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setSaved(false), SAVED_MS);
  }, []);

  const current = sections.current;
  const hasArt = !!current?.artPath;
  const ink = hasArt ? WHITE : theme.ink;
  const inkSecondary = hasArt ? 'rgba(255,255,255,0.85)' : theme.inkSecondary;
  const line = hasArt ? 'rgba(255,255,255,0.2)' : theme.hairline;
  const cardStyle = {
    backgroundColor: hasArt ? 'rgba(255,255,255,0.16)' : theme.card,
  };
  const rowHeight = ROW_HEIGHT;
  const lines = fontScale > 1.3 ? 2 : 1;
  const upcoming = sections.playingNext.length + sections.nextFrom.length;
  const allRows = useMemo(
    () => [...sections.playingNext, ...sections.nextFrom],
    [sections],
  );

  const items = useMemo(() => {
    const out: Item[] = [];
    if (current) {
      out.push({
        type: 'header',
        key: 'h-now',
        title: 'Now playing',
        hint: '',
      });
      out.push({ type: 'current', key: 'current', song: current });
    }
    if (sections.playingNext.length > 0) {
      out.push({
        type: 'header',
        key: 'h-next',
        title: 'Playing next',
        hint: 'added by you',
      });
      sections.playingNext.forEach(row =>
        out.push({ type: 'row', key: row.key, row }),
      );
    }
    if (sections.nextFrom.length > 0) {
      out.push({
        type: 'header',
        key: 'h-from',
        title: 'Next from your library',
        hint: modes.shuffle ? 'Shuffled' : '',
      });
      sections.nextFrom.forEach(row =>
        out.push({ type: 'row', key: row.key, row }),
      );
    }
    if (upcoming === 0) {
      out.push(
        current
          ? {
              type: 'empty',
              key: 'empty',
              title: QUEUE_LAST_TITLE,
              body: QUEUE_LAST_BODY,
            }
          : {
              type: 'empty',
              key: 'empty',
              title: QUEUE_EMPTY_TITLE,
              body: QUEUE_EMPTY_BODY,
            },
      );
    }
    // The footer note is part of the layout contract, whatever is queued.
    out.push({ type: 'note', key: 'note', text: QUEUE_NOTE });
    return out;
  }, [current, sections, modes.shuffle, upcoming]);

  // Real heights, reported by layout, so wrapped text at large sizes still drags to the right row.
  const measured = useRef(new Map<string, number>());
  const onMeasure = useCallback((key: string, height: number) => {
    measured.current.set(key, height);
  }, []);
  const dragItems = useCallback(
    (): DragItem[] =>
      items.map(it =>
        it.type === 'row'
          ? {
              kind: 'row',
              height: measured.current.get(it.row.key) ?? rowHeight,
              position: it.row.position,
            }
          : {
              kind: 'header',
              height:
                measured.current.get(it.key) ??
                (it.type === 'header' ? HEADER_HEIGHT : CURRENT_HEIGHT),
            },
      ),
    [items, rowHeight],
  );

  const move = useCallback(
    (from: number, to: number) => {
      store.moveInQueue(from, to);
      flashSaved();
    },
    [store, flashSaved],
  );

  const onAction = useCallback(
    (row: Row, action: RowAction) => {
      if (action === 'next') {
        store.moveInQueue(row.position, view.index + 1);
        flashSaved();
      } else if (action === 'remove') {
        store.removeFromQueue(row.position);
      } else {
        const to = moveTarget(allRows, row, action);
        if (to !== null) {
          move(row.position, to);
        }
      }
    },
    [allRows, move, store, view.index, flashSaved],
  );

  const onMenu = useCallback(
    (row: Row) => {
      Alert.alert(displayTitle(row.song), displayArtist(row.song), [
        ...(row.group === 'from'
          ? [
              {
                text: 'Play next',
                onPress: () => onAction(row, 'next'),
              },
            ]
          : []),
        {
          text: 'Remove from queue',
          style: 'destructive' as const,
          onPress: () => onAction(row, 'remove'),
        },
        { text: 'Cancel', style: 'cancel' as const },
      ]);
    },
    [onAction],
  );

  const onDragEnd = useCallback(
    (row: Row, dy: number) => {
      setScrollEnabled(true);
      const all = dragItems();
      const at = all.findIndex(
        it => it.kind === 'row' && it.position === row.position,
      );
      const to = Math.abs(dy) < 4 ? null : dragTarget(all, at, dy);
      if (to !== null && to !== row.position) {
        move(row.position, to);
      }
    },
    [dragItems, move],
  );

  // Removing the playing song plays the next one (E04-REQ-63).
  const onRemoveCurrent = useCallback(
    (song: LibrarySong, ask = false) => {
      const remove = () => store.removeFromQueue(store.getQueueView().index);
      if (!ask) {
        remove();
        return;
      }
      Alert.alert(displayTitle(song), displayArtist(song), [
        {
          text: 'Remove from queue',
          style: 'destructive',
          onPress: remove,
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    },
    [store],
  );

  const onJump = useCallback(
    (row: Row) => store.jumpToQueue(row.position),
    [store],
  );
  const onDragStart = useCallback(() => setScrollEnabled(false), []);

  const confirmClear = () =>
    Alert.alert(CLEAR_TITLE, CLEAR_BODY, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear queue',
        style: 'destructive',
        onPress: () => store.clearUpcoming(),
      },
    ]);

  const render = ({ item }: { item: Item }) => {
    switch (item.type) {
      case 'header':
        return (
          <View
            style={styles.header}
            onLayout={e => onMeasure(item.key, e.nativeEvent.layout.height)}
          >
            <Text
              accessibilityRole="header"
              style={[styles.headerTitle, { color: ink }]}
            >
              {item.title}
            </Text>
            {item.hint ? (
              <Text
                testID="queue-hint"
                style={[styles.hint, { color: inkSecondary }]}
              >
                {item.hint}
              </Text>
            ) : null}
          </View>
        );
      case 'current':
        return (
          <View
            testID="queue-current"
            accessible
            accessibilityLabel={`Now playing, ${displayTitle(
              item.song,
            )}, ${displayArtist(item.song)}`}
            accessibilityActions={[
              { name: 'remove', label: 'Remove from queue' },
            ]}
            onAccessibilityAction={() => onRemoveCurrent(item.song)}
            onLayout={e => onMeasure(item.key, e.nativeEvent.layout.height)}
            style={[styles.current, cardStyle]}
          >
            <Cover artPath={item.song.artPath} />
            <View style={styles.text}>
              <Text
                numberOfLines={lines}
                style={[styles.title, { color: ink }]}
              >
                {displayTitle(item.song)}
              </Text>
              <Text
                numberOfLines={lines}
                style={[styles.sub, { color: inkSecondary }]}
              >
                {displayArtist(item.song)}
              </Text>
            </View>
            <PulseBars
              playing={np.playing}
              color={hasArt ? WHITE : theme.primary}
            />
            <Pressable
              testID="queue-current-menu"
              accessible={false}
              importantForAccessibility="no"
              accessibilityElementsHidden
              onPress={() => onRemoveCurrent(item.song, true)}
              style={styles.touch}
            >
              <Text style={[styles.glyph, { color: ink }]}>⋯</Text>
            </Pressable>
          </View>
        );
      case 'row':
        return (
          <QueueRow
            row={item.row}
            minHeight={rowHeight}
            onMeasure={onMeasure}
            lines={lines}
            ink={ink}
            inkSecondary={inkSecondary}
            line={line}
            onJump={onJump}
            onMenu={onMenu}
            onAction={onAction}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
          />
        );
      case 'note':
        return (
          <Text style={[styles.note, { color: inkSecondary }]}>
            {item.text}
          </Text>
        );
      default:
        return (
          <View testID="queue-empty" style={styles.empty}>
            <Text
              accessibilityRole="header"
              style={[styles.emptyTitle, { color: ink }]}
            >
              {item.title}
            </Text>
            <Text style={[styles.emptyBody, { color: inkSecondary }]}>
              {item.body}
            </Text>
          </View>
        );
    }
  };

  return (
    <View
      testID="queue-sheet"
      style={[styles.flex, { backgroundColor: theme.page }]}
    >
      <Backdrop
        artPath={current?.artPath ?? null}
        reduceMotion={reduceMotion}
      />
      <SafeAreaView style={styles.flex}>
        <View style={styles.top}>
          <Pressable
            testID="queue-close"
            accessibilityRole="button"
            accessibilityLabel="Close queue"
            onPress={onClose}
            style={styles.touch}
          >
            <Text style={[styles.glyph, { color: ink }]}>⌄</Text>
          </Pressable>
          <Text
            accessibilityRole="header"
            style={[styles.topTitle, { color: ink }]}
          >
            Queue
          </Text>
          {upcoming > 0 ? (
            <Pressable
              testID="queue-clear"
              accessibilityRole="button"
              accessibilityLabel="Clear queue"
              onPress={confirmClear}
              style={styles.touch}
            >
              <Text style={[styles.clear, { color: ink }]}>Clear</Text>
            </Pressable>
          ) : (
            <View style={styles.touch} />
          )}
        </View>
        <FlashList
          data={items}
          keyExtractor={it => it.key}
          getItemType={it => it.type}
          renderItem={render}
          scrollEnabled={scrollEnabled}
          extraData={np.playing}
        />
        {saved ? (
          <View
            testID="queue-saved"
            accessibilityLiveRegion="polite"
            style={[styles.saved, { backgroundColor: theme.card }]}
          >
            <Text style={{ color: theme.ink }}>{ORDER_SAVED}</Text>
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  topTitle: { fontSize: 17, fontWeight: '600' },
  touch: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 24 },
  clear: { fontSize: 16, fontWeight: '600' },
  header: {
    minHeight: HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  headerTitle: { fontSize: 15, fontWeight: '700' },
  hint: { fontSize: 13 },
  current: {
    minHeight: CURRENT_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  text: { flex: 1 },
  title: { fontSize: 17, fontWeight: '600' },
  sub: { fontSize: 15 },
  note: { fontSize: 13, paddingHorizontal: 20, paddingVertical: 12 },
  empty: { alignItems: 'center', padding: 32, gap: 8 },
  emptyTitle: { fontSize: 20, fontWeight: '700' },
  emptyBody: { fontSize: 15, textAlign: 'center' },
  saved: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 9999,
  },
});
