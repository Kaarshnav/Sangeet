import { FlashList } from '@shopify/flash-list';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { LibraryIndex } from '../../domain/services/browse';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import {
  foldSearch,
  resultSongs,
  searchLibrary,
  type SearchResult,
} from '../../domain/services/search';
import { songCountLabel } from '../../domain/services/folders';
import { ArtistAvatar } from '../browse/ArtistAvatar';
import { Cover } from '../songs/Cover';
import { SongRow } from '../songs/SongRow';
import { useNowPlaying } from '../songs/useNowPlaying';
import { MIN_TOUCH, useTheme } from '../theme';

/** The result list updates this long after the last keystroke; the contract allows 300 ms. */
export const SEARCH_DELAY_MS = 150;

interface Props {
  songs: LibrarySong[];
  index: LibraryIndex;
  nowPlaying: NowPlayingStore;
  onOpenAlbum: (key: string) => void;
  onOpenArtist: (key: string) => void;
  locale?: string;
}

function ResultRow({
  label,
  onPress,
  testID,
  title,
  sub,
  lead,
}: {
  label: string;
  onPress: () => void;
  testID: string;
  title: string;
  sub: string;
  lead: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.row, { borderBottomColor: theme.hairline }]}
    >
      {lead}
      <View style={styles.text}>
        <Text numberOfLines={2} style={[styles.name, { color: theme.ink }]}>
          {title}
        </Text>
        <Text
          numberOfLines={2}
          style={[styles.sub, { color: theme.inkSecondary }]}
        >
          {sub}
        </Text>
      </View>
    </Pressable>
  );
}

/** Search tab: field, live results in one list, hint and no-results states (E03-REQ-42 to 46). */
export function SearchScreen({
  songs,
  index,
  nowPlaying,
  onOpenAlbum,
  onOpenArtist,
  locale,
}: Props) {
  const theme = useTheme();
  const state = useNowPlaying(nowPlaying);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const input = useRef<React.ElementRef<typeof TextInput>>(null);
  useEffect(() => {
    const t = setTimeout(() => setQuery(text), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);

  const results = useMemo(
    () => searchLibrary(songs, index.albums, index.artists, query, locale),
    [songs, index, query, locale],
  );
  const queue = useMemo(() => resultSongs(results), [results]);
  const onSong = useCallback(
    (id: string) => nowPlaying.playFrom(queue, id),
    [nowPlaying, queue],
  );
  const extra = useMemo(
    () => ({ current: state.currentId, playing: state.playing }),
    [state.currentId, state.playing],
  );
  const searching = foldSearch(query).trim() !== '';
  const openPage = (go: () => void) => {
    input.current?.blur();
    go();
  };

  return (
    <View testID="search" style={styles.flex}>
      <View style={[styles.field, { backgroundColor: theme.card }]}>
        <TextInput
          ref={input}
          testID="search-input"
          value={text}
          onChangeText={setText}
          placeholder="Search your songs, albums and artists."
          placeholderTextColor={theme.inkSecondary}
          accessibilityLabel="Search"
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          style={[styles.input, { color: theme.ink }]}
        />
      </View>
      {!searching ? (
        <View testID="search-hint" style={styles.message}>
          <Text style={[styles.hint, { color: theme.inkSecondary }]}>
            Search your songs, albums and artists.
          </Text>
        </View>
      ) : results.length === 0 ? (
        <View testID="search-empty" style={styles.message}>
          <Text style={[styles.title, { color: theme.ink }]}>No results</Text>
          <Text style={[styles.hint, { color: theme.inkSecondary }]}>
            Try a different song, album or artist.
          </Text>
        </View>
      ) : (
        <FlashList
          testID="search-results"
          data={results}
          extraData={extra}
          getItemType={r => r.kind}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          keyExtractor={r => `${r.kind}:${r.id}`}
          renderItem={({ item }: { item: SearchResult }) =>
            item.kind === 'song' ? (
              <SongRow
                song={item.song}
                current={extra.current === item.song.trackId}
                playing={extra.playing}
                onPress={onSong}
                typed
              />
            ) : item.kind === 'album' ? (
              <ResultRow
                testID="album-result"
                label={`Album: ${item.album.name}, ${item.album.artist}, opens album`}
                title={item.album.name}
                sub={`Album \u00B7 ${item.album.artist}`}
                lead={<Cover artPath={item.album.artPath} />}
                onPress={() => openPage(() => onOpenAlbum(item.album.key))}
              />
            ) : (
              <ResultRow
                testID="artist-result"
                label={`Artist: ${item.artist.name}, ${songCountLabel(
                  item.artist.availableCount,
                )}, opens artist`}
                title={item.artist.name}
                sub={`Artist \u00B7 ${songCountLabel(
                  item.artist.availableCount,
                )}`}
                lead={<ArtistAvatar artist={item.artist} />}
                onPress={() => openPage(() => onOpenArtist(item.artist.key))}
              />
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: {
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 9999,
    paddingHorizontal: 16,
  },
  input: { minHeight: MIN_TOUCH, fontSize: 17 },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 4,
  },
  title: { fontSize: 20, fontWeight: '700' },
  hint: { fontSize: 17, textAlign: 'center' },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1 },
  name: { fontSize: 17, fontWeight: '600' },
  sub: { fontSize: 15 },
});
