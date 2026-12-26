import { FlashList } from '@shopify/flash-list';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import {
  albumRows,
  albumSummary,
  type Album,
  type AlbumRow,
} from '../../domain/services/browse';
import {
  displayArtist,
  displayTitle,
  formatDuration,
  spokenDuration,
} from '../../domain/services/songs';
import { Cover } from '../songs/Cover';
import { PulseBars } from '../songs/PulseBars';
import { useNowPlaying } from '../songs/useNowPlaying';
import { MIN_TOUCH, useTheme } from '../theme';
import { usePlaylistActions } from '../playlists/playlistActions';
import { PlayButtons } from './PlayButtons';

interface Props {
  album: Album;
  nowPlaying: NowPlayingStore;
  onOpenArtist: (key: string) => void;
}

/** Album page: header, then tracks by disc and number (REQ-29 to 33, 38). */
export function AlbumPage({ album, nowPlaying, onOpenArtist }: Props) {
  const theme = useTheme();
  const playlists = usePlaylistActions();
  const state = useNowPlaying(nowPlaying);
  const rows = useMemo(() => albumRows(album), [album]);
  const extra = useMemo(
    () => ({ current: state.currentId, playing: state.playing }),
    [state.currentId, state.playing],
  );
  const n = album.availableCount;
  const unknownArtist = album.artist === 'Unknown artist';

  const header = (
    <View style={styles.header}>
      <Cover artPath={album.artPath} size={180} radius={28} />
      <Text
        testID="album-title"
        accessibilityRole="header"
        style={[styles.title, { color: theme.ink }]}
      >
        {album.name}
      </Text>
      <Pressable
        testID="album-artist"
        accessibilityRole="button"
        accessibilityLabel={`Artist: ${album.artist}, opens artist`}
        onPress={() => onOpenArtist(album.artistKey)}
        style={styles.artistButton}
      >
        <Text
          style={[
            styles.artist,
            {
              color:
                album.compilation || unknownArtist
                  ? theme.inkSecondary
                  : theme.primary,
            },
          ]}
        >
          {album.artist}
        </Text>
      </Pressable>
      <Text
        testID="album-summary"
        style={[styles.summary, { color: theme.inkSecondary }]}
      >
        {albumSummary(album)}
      </Text>
      <PlayButtons
        canPlay={n > 0}
        canShuffle={n > 1}
        onPlay={() => nowPlaying.playAll(album.songs)}
        onShuffle={() => nowPlaying.shuffle(album.songs)}
        onAddAll={
          playlists
            ? () =>
                playlists.addToPlaylist(album.songs.filter(s => s.available))
            : undefined
        }
      />
    </View>
  );

  const renderRow = (row: AlbumRow) => {
    if (row.type === 'disc') {
      return (
        <Text
          testID="disc-heading"
          accessibilityRole="header"
          style={[styles.disc, { color: theme.inkSecondary }]}
        >
          {`Disc ${row.disc}`}
        </Text>
      );
    }
    const { song } = row;
    const current = extra.current === song.trackId;
    const grey = song.available ? 1 : 0.45;
    const spoken = spokenDuration(song.durationMs);
    const label = [
      row.number ? `Track ${row.number}` : null,
      displayTitle(song),
      album.compilation ? displayArtist(song) : null,
      spoken || null,
      song.available ? null : 'Unavailable',
      current ? 'now playing' : null,
    ]
      .filter(Boolean)
      .join(', ');
    return (
      <Pressable
        testID="track-row"
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: current, disabled: !song.available }}
        onPress={() => nowPlaying.playFrom(album.songs, song.trackId)}
        style={[styles.row, { borderBottomColor: theme.hairline }]}
      >
        <View style={styles.number}>
          {current ? (
            <PulseBars playing={extra.playing} color={theme.primary} />
          ) : (
            <Text style={[styles.numberText, { color: theme.inkSecondary }]}>
              {row.number ?? '–'}
            </Text>
          )}
        </View>
        <View style={styles.text}>
          <Text
            numberOfLines={2}
            style={[
              styles.rowTitle,
              { color: current ? theme.primary : theme.ink, opacity: grey },
            ]}
          >
            {displayTitle(song)}
          </Text>
          {album.compilation ? (
            <Text
              testID="track-artist"
              numberOfLines={1}
              style={[styles.sub, { color: theme.inkSecondary, opacity: grey }]}
            >
              {displayArtist(song)}
            </Text>
          ) : null}
          {song.available ? null : (
            <Text
              testID="unavailable-label"
              style={[styles.sub, { color: theme.critical }]}
            >
              Unavailable
            </Text>
          )}
        </View>
        <Text
          style={[styles.sub, { color: theme.inkSecondary, opacity: grey }]}
        >
          {formatDuration(song.durationMs)}
        </Text>
      </Pressable>
    );
  };

  return (
    <View testID="album-page" style={styles.flex}>
      <FlashList
        data={rows}
        extraData={extra}
        keyExtractor={r => r.key}
        getItemType={r => r.type}
        ListHeaderComponent={header}
        renderItem={({ item }) => renderRow(item)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { alignItems: 'center', paddingHorizontal: 16, paddingBottom: 16 },
  title: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 16,
    textAlign: 'center',
  },
  artistButton: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  artist: { fontSize: 18, fontWeight: '600', textAlign: 'center' },
  summary: { fontSize: 15, textAlign: 'center' },
  disc: {
    fontSize: 15,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  number: { width: 28, alignItems: 'center' },
  numberText: { fontSize: 15, fontVariant: ['tabular-nums'] },
  text: { flex: 1 },
  rowTitle: { fontSize: 17, fontWeight: '600' },
  sub: { fontSize: 15, fontVariant: ['tabular-nums'] },
});
