import { FlashList } from '@shopify/flash-list';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import {
  buildFolderTree,
  folderQueue,
  resolveFolder,
  songCountLabel,
  type FolderNode,
} from '../../domain/services/folders';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import { SongRow } from '../songs/SongRow';
import { useNowPlaying } from '../songs/useNowPlaying';
import { MIN_TOUCH, useTheme } from '../theme';

type Item =
  | { kind: 'folder'; node: FolderNode }
  | { kind: 'song'; song: LibrarySong };

function FolderRow({
  node,
  onOpen,
}: {
  node: FolderNode;
  onOpen: (name: string) => void;
}) {
  const theme = useTheme();
  const count = songCountLabel(node.availableCount);
  return (
    <Pressable
      testID="folder-row"
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${node.name}, ${count}, folder`}
      onPress={() => onOpen(node.name)}
      style={[styles.row, { borderBottomColor: theme.hairline }]}
    >
      <View style={[styles.icon, { backgroundColor: theme.card }]}>
        <Text style={styles.iconGlyph}>{'\u{1F4C1}'}</Text>
      </View>
      <View style={styles.text}>
        <Text numberOfLines={2} style={[styles.name, { color: theme.ink }]}>
          {node.name}
        </Text>
        <Text style={[styles.sub, { color: theme.inkSecondary }]}>{count}</Text>
      </View>
      <Text style={[styles.sub, { color: theme.inkSecondary }]}>
        {'\u203A'}
      </Text>
    </Pressable>
  );
}

/** Library > Folders: the Documents tree, one level at a time (E03-REQ-39 to 41). */
export function FoldersScreen({
  songs,
  nowPlaying,
  locale,
  scanning = false,
}: {
  songs: LibrarySong[];
  nowPlaying: NowPlayingStore;
  locale?: string;
  scanning?: boolean;
}) {
  const theme = useTheme();
  const state = useNowPlaying(nowPlaying);
  const root = useMemo(() => buildFolderTree(songs, locale), [songs, locale]);
  const [path, setPath] = useState<string[]>([]);
  const node = useMemo(() => resolveFolder(root, path), [root, path]);
  // The open folder vanished (removed in Files, then rescanned): go to the nearest parent.
  useEffect(() => {
    if (!scanning && node.path.length !== path.length) {
      setPath(node.path);
    }
  }, [node, path, scanning]);

  const items = useMemo<Item[]>(
    () => [
      ...node.folders.map(n => ({ kind: 'folder' as const, node: n })),
      ...node.songs.map(s => ({ kind: 'song' as const, song: s })),
    ],
    [node],
  );
  const queue = useMemo(() => folderQueue(node), [node]);
  const onSong = useCallback(
    (id: string) => nowPlaying.playFrom(queue, id),
    [nowPlaying, queue],
  );
  const open = useCallback(
    (name: string) => setPath([...node.path, name]),
    [node],
  );
  const extra = useMemo(
    () => ({ current: state.currentId, playing: state.playing }),
    [state.currentId, state.playing],
  );
  const parent = node.path.length > 0 ? node.path.slice(0, -1) : null;

  return (
    <View testID="folders" style={styles.flex}>
      {parent ? (
        <Pressable
          testID="folder-back"
          accessibilityRole="button"
          accessibilityLabel={`Back to ${
            parent.length > 0 ? parent[parent.length - 1] : 'all folders'
          }`}
          onPress={() => setPath(parent)}
          style={styles.back}
        >
          <Text style={[styles.backText, { color: theme.primary }]}>
            {'\u2039 Back'}
          </Text>
        </Pressable>
      ) : null}
      <View style={styles.header}>
        <Text
          testID="folder-title"
          accessibilityRole="header"
          numberOfLines={2}
          style={[styles.count, { color: theme.ink }]}
        >
          {node.path.length > 0 ? node.name : 'All folders'}
        </Text>
        <Text
          testID="folder-count"
          style={[styles.sub, { color: theme.inkSecondary }]}
        >
          {songCountLabel(node.availableCount)}
        </Text>
      </View>
      <FlashList
        key={node.path.join('/')}
        data={items}
        extraData={extra}
        getItemType={i => i.kind}
        keyExtractor={i =>
          i.kind === 'folder' ? `f:${i.node.name}` : i.song.trackId
        }
        renderItem={({ item }) =>
          item.kind === 'folder' ? (
            <FolderRow node={item.node} onOpen={open} />
          ) : (
            <SongRow
              song={item.song}
              current={extra.current === item.song.trackId}
              playing={extra.playing}
              onPress={onSong}
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  back: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  backText: { fontSize: 17, fontWeight: '600' },
  header: { paddingHorizontal: 16, paddingVertical: 8 },
  count: { fontSize: 20, fontWeight: '700' },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlyph: { fontSize: 22 },
  text: { flex: 1 },
  name: { fontSize: 17, fontWeight: '600' },
  sub: { fontSize: 15 },
});
