import { FlashList } from '@shopify/flash-list';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { PlaylistEntry } from '../../domain/ports/PlaylistStore';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import type { PlaylistService } from '../../domain/services/PlaylistService';
import {
  COPY_ALL_UNAVAILABLE,
  COPY_EMPTY_BODY,
  COPY_EMPTY_TITLE,
  detailSummary,
  MESSAGE_ORDER_SAVED,
  MESSAGE_SAVE_FAILED,
  MESSAGE_REMOVE_HERE,
  MESSAGE_UNAVAILABLE_ROW,
} from '../../domain/services/playlists';
import { dragTarget, type DragItem } from '../../domain/services/queueView';
import { displayTitle } from '../../domain/services/songs';
import { PlayButtons } from '../browse/PlayButtons';
import { useNowPlaying } from '../songs/useNowPlaying';
import { MIN_TOUCH, useTheme } from '../theme';
import { EntryRow, ENTRY_HEIGHT, type EntryAction } from './EntryRow';
import { PlaylistCover } from './PlaylistCover';
import { usePlaylistActions } from './playlistActions';
import { usePlaylistDetail } from './usePlaylists';

interface Props {
  service: PlaylistService;
  id: number;
  library: LibrarySong[];
  /** False while another tab is shown: no reloads then. */
  active?: boolean;
  nowPlaying: NowPlayingStore;
  onBack: () => void;
  /** The playlist was deleted or is gone; the shell returns to the list. */
  onClosed: () => void;
  /** Story 5.2: adds a "Favourite" entry to the row menu. */
  onToggleFavourite?: (song: LibrarySong) => void;
}

/** Playlist detail: header, rows, Edit mode (E05-REQ-14 to 33, 37). */
export function PlaylistDetail({
  service,
  id,
  library,
  active = true,
  nowPlaying,
  onBack,
  onClosed,
  onToggleFavourite,
}: Props) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const actions = usePlaylistActions();
  const np = useNowPlaying(nowPlaying);
  const { detail, setDetail, reload, invalidate } = usePlaylistDetail(
    service,
    id,
    library,
    active,
  );
  const [editing, setEditing] = useState(false);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const lines = fontScale > 1.3 ? 2 : 1;
  const entries = useMemo(() => detail?.entries ?? [], [detail]);

  useEffect(() => {
    if (detail === null) {
      onClosed();
    }
  }, [detail, onClosed]);
  useEffect(() => {
    // Edit is hidden for an empty playlist (E05-REQ-28).
    if (editing && detail && detail.entries.length === 0) {
      setEditing(false);
    }
  }, [editing, detail]);

  const measured = useRef(new Map<string, number>());
  const onMeasure = useCallback((trackId: string, height: number) => {
    measured.current.set(trackId, height);
  }, []);

  // Callbacks read the latest entries through a ref, so rows keep stable props
  // when the list reloads.
  const live = useRef({ detail, entries, actions });
  live.current = { detail, entries, actions };
  // A failed write tells the listener and leaves the screen showing the database.
  const guard = useCallback(
    async (fn: () => Promise<unknown>) => {
      try {
        await fn();
      } catch {
        live.current.actions?.notify(MESSAGE_SAVE_FAILED);
        reload();
      }
    },
    [reload],
  );

  const playFrom = useCallback(
    (e: PlaylistEntry) => nowPlaying.playFrom(live.current.entries, e.trackId),
    [nowPlaying],
  );
  const onMissing = useCallback(
    (e: PlaylistEntry) =>
      Alert.alert('File not found', MESSAGE_UNAVAILABLE_ROW, [
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => guard(() => service.removeSong(id, e.trackId)),
        },
        { text: 'OK', style: 'cancel' },
      ]),
    [service, id, guard],
  );
  const onMenu = useCallback(
    (e: PlaylistEntry) =>
      Alert.alert(displayTitle(e), MESSAGE_REMOVE_HERE, [
        { text: 'Play next', onPress: () => nowPlaying.playNext([e]) },
        { text: 'Add to queue', onPress: () => nowPlaying.addToQueue([e]) },
        ...(onToggleFavourite
          ? [{ text: 'Favourite', onPress: () => onToggleFavourite(e) }]
          : []),
        ...(live.current.actions
          ? [
              {
                text: 'Add to another playlist',
                onPress: () => live.current.actions?.addToPlaylist([e]),
              },
            ]
          : []),
        {
          text: 'Remove from this playlist',
          style: 'destructive' as const,
          onPress: () => guard(() => service.removeSong(id, e.trackId)),
        },
        { text: 'Cancel', style: 'cancel' as const },
      ]),
    [nowPlaying, service, id, onToggleFavourite, guard],
  );

  // Saved at once; the shown order changes first so a drop feels instant (E05-REQ-26).
  const move = useCallback(
    async (from: number, to: number) => {
      const cur = live.current.detail;
      if (!cur || from === to || to < 0 || to >= cur.entries.length) {
        return;
      }
      const next = [...cur.entries];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      // A reload that started before this move must not bring the old order back.
      invalidate();
      const shown = { ...cur, entries: next };
      live.current = { ...live.current, detail: shown, entries: next };
      setDetail(shown);
      try {
        await service.move(id, from, to);
        live.current.actions?.notify(MESSAGE_ORDER_SAVED);
      } catch {
        live.current.actions?.notify(MESSAGE_SAVE_FAILED);
        reload();
      }
    },
    [service, id, setDetail, reload, invalidate],
  );

  const onAction = useCallback(
    (e: PlaylistEntry, action: EntryAction) => {
      const at = live.current.entries.findIndex(x => x.trackId === e.trackId);
      if (action === 'remove') {
        guard(() => service.removeSong(id, e.trackId));
      } else if (at >= 0) {
        move(at, action === 'up' ? at - 1 : at + 1);
      }
    },
    [service, id, move, guard],
  );

  const onDragEnd = useCallback(
    (e: PlaylistEntry, dy: number) => {
      setScrollEnabled(true);
      const list = live.current.entries;
      const at = list.findIndex(x => x.trackId === e.trackId);
      if (at < 0 || Math.abs(dy) < 4) {
        return;
      }
      const items: DragItem[] = list.map((x, i) => ({
        kind: 'row',
        height: measured.current.get(x.trackId) ?? ENTRY_HEIGHT,
        position: i,
      }));
      const to = dragTarget(items, at, dy);
      if (to !== null && to !== at) {
        move(at, to);
      }
    },
    [move],
  );
  const onDragStart = useCallback(() => setScrollEnabled(false), []);

  if (!detail) {
    return <View testID="playlist-detail" style={styles.flex} />;
  }
  const { name, availableCount, unavailableCount, totalMs } = detail;
  const empty = entries.length === 0;
  const allMissing = !empty && availableCount === 0;
  const canPlay = availableCount > 0;

  const openMenu = () =>
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: ['Rename', 'Delete playlist', 'Cancel'],
        destructiveButtonIndex: 1,
        cancelButtonIndex: 2,
        userInterfaceStyle: theme.dark ? 'dark' : 'light',
      },
      i => {
        if (i === 0) {
          actions?.rename(id, name);
        } else if (i === 1) {
          Alert.alert(
            `Delete \u201C${name}\u201D?`,
            'The songs stay on your iPhone. Only the playlist is deleted.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () =>
                  guard(async () => {
                    await service.delete(id);
                    onClosed();
                  }),
              },
            ],
          );
        }
      },
    );

  const header = (
    <View style={styles.header}>
      <PlaylistCover collage={collageOf(entries)} size={160} radius={20} />
      <Text
        testID="playlist-title"
        accessibilityRole="header"
        style={[styles.name, { color: theme.ink }]}
      >
        {name}
      </Text>
      <Text
        testID="playlist-summary"
        style={[styles.summary, { color: theme.inkSecondary }]}
      >
        {detailSummary(availableCount, totalMs)}
      </Text>
      {unavailableCount > 0 ? (
        <Text
          testID="playlist-unavailable"
          style={[styles.summary, { color: theme.critical }]}
        >
          {`${unavailableCount} unavailable`}
        </Text>
      ) : null}
      <PlayButtons
        canPlay={canPlay}
        canShuffle={canPlay}
        onPlay={() => nowPlaying.playAll(entries)}
        onShuffle={() => nowPlaying.shuffle(entries)}
      />
      <Pressable
        testID="add-songs"
        accessibilityRole="button"
        accessibilityLabel="Add songs"
        onPress={() => actions?.pickSongs(id, name)}
        style={styles.addSongs}
      >
        <Text style={[styles.addText, { color: theme.primary }]}>
          + Add songs
        </Text>
      </Pressable>
      {allMissing ? (
        <Text
          testID="playlist-all-unavailable"
          style={[styles.note, { color: theme.inkSecondary }]}
        >
          {COPY_ALL_UNAVAILABLE}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View testID="playlist-detail" style={styles.flex}>
      <View style={styles.bar}>
        <Pressable
          testID="playlist-back"
          accessibilityRole="button"
          accessibilityLabel="Back to Playlists"
          onPress={onBack}
          style={styles.icon}
        >
          <Text style={[styles.glyph, { color: theme.primary }]}>
            {'\u2039'}
          </Text>
        </Pressable>
        <View style={styles.right}>
          {empty ? null : (
            <Pressable
              testID="playlist-edit"
              accessibilityRole="button"
              accessibilityLabel={editing ? 'Done' : 'Edit'}
              onPress={() => setEditing(v => !v)}
              style={styles.icon}
            >
              <Text style={[styles.edit, { color: theme.primary }]}>
                {editing ? 'Done' : 'Edit'}
              </Text>
            </Pressable>
          )}
          <Pressable
            testID="settings-button-playlist"
            accessibilityRole="button"
            accessibilityLabel="Settings"
            accessibilityState={{ disabled: true }}
            disabled
            style={styles.icon}
          >
            <Text style={[styles.glyph, { color: theme.ink }]}>{'\u2699'}</Text>
          </Pressable>
          <Pressable
            testID="playlist-menu"
            accessibilityRole="button"
            accessibilityLabel="More"
            onPress={openMenu}
            style={styles.icon}
          >
            <Text style={[styles.glyph, { color: theme.ink }]}>{'\u22EF'}</Text>
          </Pressable>
        </View>
      </View>
      <FlashList
        data={entries}
        extraData={{ current: np.currentId, playing: np.playing, editing }}
        keyExtractor={e => e.trackId}
        scrollEnabled={scrollEnabled}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View testID="playlist-empty" style={styles.empty}>
            <Text
              accessibilityRole="header"
              style={[styles.emptyTitle, { color: theme.ink }]}
            >
              {COPY_EMPTY_TITLE}
            </Text>
            <Text style={[styles.emptyBody, { color: theme.inkSecondary }]}>
              {COPY_EMPTY_BODY}
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <EntryRow
            entry={item}
            index={index}
            count={entries.length}
            current={np.currentId === item.trackId}
            playing={np.playing}
            editing={editing}
            lines={lines}
            onPlay={playFrom}
            onMenu={onMenu}
            onMissing={onMissing}
            onAction={onAction}
            onMeasure={onMeasure}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
          />
        )}
      />
    </View>
  );
}

/** First four available songs, in order, for the header collage (E05-REQ-14). */
function collageOf(entries: PlaylistEntry[]): (string | null)[] {
  const art: (string | null)[] = [];
  for (const e of entries) {
    if (e.available) {
      art.push(e.artPath);
      if (art.length === 4) {
        break;
      }
    }
  }
  return art;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  right: { flexDirection: 'row', alignItems: 'center' },
  icon: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 26 },
  edit: { fontSize: 17, fontWeight: '600' },
  header: { alignItems: 'center', paddingHorizontal: 16, paddingBottom: 16 },
  name: { fontSize: 24, fontWeight: '700', marginTop: 16, textAlign: 'center' },
  summary: { fontSize: 15, textAlign: 'center' },
  addSongs: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    marginTop: 8,
    justifyContent: 'center',
  },
  addText: { fontSize: 16, fontWeight: '600' },
  note: { fontSize: 15, textAlign: 'center', marginTop: 8 },
  empty: { alignItems: 'center', padding: 32, gap: 8 },
  emptyTitle: { fontSize: 20, fontWeight: '700' },
  emptyBody: { fontSize: 15, textAlign: 'center' },
});
