import { FlashList } from '@shopify/flash-list';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { PlaylistSummary } from '../../domain/ports/PlaylistStore';
import type { PlaylistService } from '../../domain/services/PlaylistService';
import { plural } from '../../domain/services/playlists';
import { MIN_TOUCH, useTheme } from '../theme';
import { PlaylistCover } from './PlaylistCover';
import { usePlaylistActions } from './playlistActions';
import { usePlaylistList } from './usePlaylists';

interface Props {
  service: PlaylistService;
  library: LibrarySong[];
  /** False while another tab is shown: no reloads then. */
  active?: boolean;
  onOpen: (id: number) => void;
  /** Story 5.2 supplies these; without them the two fixed rows stay inert. */
  onOpenFavourites?: () => void;
  onOpenRecents?: () => void;
}

type Item =
  | { type: 'fixed'; key: 'favourites' | 'recents' }
  | { type: 'new'; key: 'new' }
  | { type: 'playlist'; key: string; list: PlaylistSummary };

/** Favourites, Recently played, then playlists A to Z, and New playlist (E05-REQ-01 to 03). */
export function PlaylistsTab({
  service,
  library,
  active = true,
  onOpen,
  onOpenFavourites,
  onOpenRecents,
}: Props) {
  const theme = useTheme();
  const actions = usePlaylistActions();
  const lists = usePlaylistList(service, library, active);
  const items = useMemo<Item[]>(
    () => [
      { type: 'fixed', key: 'favourites' },
      { type: 'fixed', key: 'recents' },
      ...(lists ?? []).map(
        (list): Item => ({ type: 'playlist', key: `p${list.id}`, list }),
      ),
      // The contract puts the button after the playlists (E05-REQ-01).
      { type: 'new', key: 'new' },
    ],
    [lists],
  );
  return (
    <View testID="playlists-tab" style={styles.flex}>
      <FlashList
        data={items}
        keyExtractor={i => i.key}
        getItemType={i => i.type}
        renderItem={({ item }) => {
          if (item.type === 'fixed') {
            const fav = item.key === 'favourites';
            const press = fav ? onOpenFavourites : onOpenRecents;
            return (
              <Pressable
                testID={fav ? 'row-favourites' : 'row-recents'}
                accessibilityRole="button"
                accessibilityLabel={fav ? 'Favourites' : 'Recently played'}
                accessibilityState={{ disabled: !press }}
                disabled={!press}
                onPress={press}
                style={[styles.row, { borderBottomColor: theme.hairline }]}
              >
                <View
                  style={[
                    styles.tile,
                    { backgroundColor: fav ? theme.critical : theme.brand },
                  ]}
                >
                  <Text style={styles.tileGlyph}>
                    {fav ? '\u2665' : '\u25F7'}
                  </Text>
                </View>
                <Text style={[styles.name, { color: theme.ink }]}>
                  {fav ? 'Favourites' : 'Recently played'}
                </Text>
              </Pressable>
            );
          }
          if (item.type === 'new') {
            return (
              <Pressable
                testID="new-playlist"
                accessibilityRole="button"
                accessibilityLabel="New playlist"
                onPress={() => actions?.newPlaylist()}
                style={[styles.new, { borderColor: theme.primary }]}
              >
                <Text style={[styles.newText, { color: theme.primary }]}>
                  + New playlist
                </Text>
              </Pressable>
            );
          }
          return <ListRow list={item.list} onOpen={onOpen} />;
        }}
      />
    </View>
  );
}

const ListRow = memo(function PlaylistListRow({
  list,
  onOpen,
}: {
  list: PlaylistSummary;
  onOpen: (id: number) => void;
}) {
  const theme = useTheme();
  const count = plural(list.availableCount, 'song');
  return (
    <Pressable
      testID="playlist-row"
      accessibilityRole="button"
      accessibilityLabel={`${list.name}, ${count}`}
      onPress={() => onOpen(list.id)}
      style={[styles.row, { borderBottomColor: theme.hairline }]}
    >
      <PlaylistCover collage={list.collage} />
      <View style={styles.text}>
        <Text numberOfLines={2} style={[styles.name, { color: theme.ink }]}>
          {list.name}
        </Text>
        <Text style={[styles.sub, { color: theme.inkSecondary }]}>{count}</Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tile: {
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileGlyph: { color: '#FFFFFF', fontSize: 22 },
  text: { flex: 1 },
  name: { fontSize: 17, fontWeight: '600', flexShrink: 1 },
  sub: { fontSize: 15 },
  new: {
    minHeight: MIN_TOUCH,
    margin: 16,
    borderRadius: 9999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newText: { fontSize: 16, fontWeight: '600' },
});
