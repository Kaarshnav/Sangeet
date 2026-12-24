import { StyleSheet, Text, View } from 'react-native';
import type { Artist } from '../../domain/services/browse';
import { Cover } from '../songs/Cover';
import { useTheme } from '../theme';

export const initialOf = (artist: Artist) =>
  artist.unknown
    ? '?'
    : Array.from(artist.name.trim())[0]?.toUpperCase() ?? '?';

/** Initial-letter avatar (REQ-34). */
export function ArtistAvatar({
  artist,
  size = 48,
}: {
  artist: Artist;
  size?: number;
}) {
  const theme = useTheme();
  return (
    <View
      testID="artist-avatar"
      accessible={false}
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: theme.brand,
        },
        artist.unknown && styles.dim,
      ]}
    >
      <Text style={[styles.initial, { fontSize: Math.round(size * 0.42) }]}>
        {initialOf(artist)}
      </Text>
    </View>
  );
}

/** Round collage of up to four album covers; one album gets the avatar (REQ-37). */
export function ArtistCollage({
  artist,
  size = 160,
}: {
  artist: Artist;
  size?: number;
}) {
  if (artist.albums.length < 2) {
    return <ArtistAvatar artist={artist} size={size} />;
  }
  const half = size / 2;
  return (
    <View
      testID="artist-collage"
      accessible={false}
      style={[
        styles.collage,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      {artist.albums.slice(0, 4).map(a => (
        <Cover key={a.key} artPath={a.artPath} size={half} radius={0} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.5 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#FFFFFF', fontWeight: '700' },
  collage: { flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden' },
});
