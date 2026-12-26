import { FlashList } from '@shopify/flash-list';
import { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import { artistSummary, type Artist } from '../../domain/services/browse';
import { SongRow } from '../songs/SongRow';
import { useNowPlaying } from '../songs/useNowPlaying';
import { useTheme } from '../theme';
import { AlbumGrid } from './AlbumGrid';
import { ArtistCollage } from './ArtistAvatar';
import { usePlaylistActions } from '../playlists/playlistActions';
import { PlayButtons } from './PlayButtons';

interface Props {
  artist: Artist;
  nowPlaying: NowPlayingStore;
  onOpenAlbum: (key: string) => void;
}

/** Artist page: collage, counts, Play, Shuffle, Albums grid, Songs list (REQ-37, 38). */
export function ArtistPage({ artist, nowPlaying, onOpenAlbum }: Props) {
  const theme = useTheme();
  const playlists = usePlaylistActions();
  const state = useNowPlaying(nowPlaying);
  const extra = useMemo(
    () => ({ current: state.currentId, playing: state.playing }),
    [state.currentId, state.playing],
  );
  const onPress = useCallback(
    (id: string) => nowPlaying.playFrom(artist.songs, id),
    [nowPlaying, artist.songs],
  );
  const n = artist.availableCount;

  const header = (
    <View>
      <View style={styles.header}>
        <ArtistCollage artist={artist} />
        <Text
          testID="artist-name"
          accessibilityRole="header"
          style={[
            styles.title,
            { color: artist.unknown ? theme.inkSecondary : theme.ink },
          ]}
        >
          {artist.name}
        </Text>
        <Text
          testID="artist-summary"
          style={[styles.summary, { color: theme.inkSecondary }]}
        >
          {artistSummary(artist)}
        </Text>
        <PlayButtons
          canPlay={n > 0}
          canShuffle={n > 0}
          onPlay={() => nowPlaying.playAll(artist.songs)}
          onShuffle={() => nowPlaying.shuffle(artist.songs)}
          onAddAll={
            playlists
              ? () =>
                  playlists.addToPlaylist(artist.songs.filter(s => s.available))
              : undefined
          }
        />
      </View>
      <Text
        accessibilityRole="header"
        style={[styles.section, { color: theme.ink }]}
      >
        Albums
      </Text>
      <AlbumGrid albums={artist.albums} onOpen={onOpenAlbum} />
      <Text
        accessibilityRole="header"
        style={[styles.section, { color: theme.ink }]}
      >
        Songs
      </Text>
    </View>
  );

  return (
    <View testID="artist-page" style={styles.flex}>
      <FlashList
        data={artist.songs}
        extraData={extra}
        keyExtractor={s => s.trackId}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <SongRow
            song={item}
            current={extra.current === item.trackId}
            playing={extra.playing}
            onPress={onPress}
            subline="album"
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  title: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 16,
    textAlign: 'center',
  },
  summary: { fontSize: 15, textAlign: 'center' },
  section: {
    fontSize: 20,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
