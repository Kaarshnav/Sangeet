import { FlashList } from '@shopify/flash-list';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Artist } from '../../domain/services/browse';
import { useTheme } from '../theme';
import { ArtistAvatar } from './ArtistAvatar';

const countLabel = (n: number) => `${n} ${n === 1 ? 'song' : 'songs'}`;

function ArtistRow({
  artist,
  onOpen,
}: {
  artist: Artist;
  onOpen: (key: string) => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID="artist-row"
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${artist.name}, ${countLabel(
        artist.availableCount,
      )}`}
      onPress={() => onOpen(artist.key)}
      style={[styles.row, { borderBottomColor: theme.hairline }]}
    >
      <ArtistAvatar artist={artist} />
      <View style={styles.text}>
        <Text
          numberOfLines={2}
          style={[
            styles.name,
            { color: artist.unknown ? theme.inkSecondary : theme.ink },
          ]}
        >
          {artist.name}
        </Text>
        <Text style={[styles.sub, { color: theme.inkSecondary }]}>
          {countLabel(artist.availableCount)}
        </Text>
      </View>
    </Pressable>
  );
}

/** Library > Artists: avatar, name, song count (REQ-34, 36). */
export function ArtistsScreen({
  artists,
  onOpen,
}: {
  artists: Artist[];
  onOpen: (key: string) => void;
}) {
  return (
    <View testID="artists" style={styles.flex}>
      <FlashList
        data={artists}
        keyExtractor={a => a.key}
        renderItem={({ item }) => <ArtistRow artist={item} onOpen={onOpen} />}
      />
    </View>
  );
}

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
  text: { flex: 1 },
  name: { fontSize: 17, fontWeight: '600' },
  sub: { fontSize: 15 },
});
