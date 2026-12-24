import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useWindowDimensions } from 'react-native';
import type { Album } from '../../domain/services/browse';
import { Cover } from '../songs/Cover';
import { useTheme } from '../theme';

const GAP = 12;
const SIDE = 16;

/** Edge of a cover in a two-column grid (REQ-25). */
export function useCoverEdge(): number {
  const { width } = useWindowDimensions();
  return Math.floor((width - SIDE * 2 - GAP) / 2);
}

export const albumLabel = (album: Album) =>
  `${album.name}, ${album.artist}, ${album.availableCount} ${
    album.availableCount === 1 ? 'song' : 'songs'
  }`;

/** One album in a grid: cover, name, artist; one VoiceOver element. */
export const AlbumCard = memo(function Card({
  album,
  size,
  onPress,
}: {
  album: Album;
  size: number;
  onPress: (key: string) => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID="album-card"
      accessible
      accessibilityRole="button"
      accessibilityLabel={albumLabel(album)}
      onPress={() => onPress(album.key)}
      style={[styles.card, { width: size }]}
    >
      <Cover artPath={album.artPath} size={size} radius={16} />
      <Text
        numberOfLines={2}
        style={[
          styles.name,
          { color: theme.ink },
          album.availableCount === 0 && styles.dim,
        ]}
      >
        {album.name}
      </Text>
      <Text
        numberOfLines={1}
        style={[styles.artist, { color: theme.inkSecondary }]}
      >
        {album.artist}
      </Text>
    </Pressable>
  );
});

/** Non-virtualised two-column grid, for an artist's own albums. */
export function AlbumGrid({
  albums,
  onOpen,
}: {
  albums: Album[];
  onOpen: (key: string) => void;
}) {
  const size = useCoverEdge();
  return (
    <View style={styles.grid}>
      {albums.map(a => (
        <AlbumCard key={a.key} album={a} size={size} onPress={onOpen} />
      ))}
    </View>
  );
}

export const gridStyles = { side: SIDE, gap: GAP };

const styles = StyleSheet.create({
  dim: { opacity: 0.45 },
  card: { marginBottom: 16 },
  name: { fontSize: 16, fontWeight: '600', marginTop: 8 },
  artist: { fontSize: 14 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    paddingHorizontal: SIDE,
  },
});
